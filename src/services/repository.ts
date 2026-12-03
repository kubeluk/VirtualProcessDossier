import { Store, prefixes, parse, serialize, safeIri, textLiteral, compact } from '../domain/rdf'
import type { DatasetKind, DatasetSummary, Filters, Page, RunSummary } from '../domain/types'
import { extension } from '../extension'

export interface Binding {
  [key: string]: { value: string; type: string }
}

/**
 * Predicates that lead from a record to the blank nodes it owns (quantities, distributions,
 * derivations, ordered lists, shape constraints). Traversal is limited to these predicates so a
 * closure never walks the whole graph.
 */
const NESTED = `rdf:first|rdf:rest|sosa:hasResult|geo:hasSize|dcat:distribution|prov:qualifiedDerivation|wild:hasChildActivities|sh:property|sh:path|sh:node|sh:or|sh:xone|sh:and|sh:not|sh:in|sh:qualifiedValueShape|sh:inversePath|sh:zeroOrMorePath`
const added = () => extension().queries ?? {}
export const closure = (root = '?root') =>
  `${root} (${[NESTED, ...(added().nested ?? [])].join('|')})* ?s . FILTER(?s = ${root} || isBlank(?s)) ?s ?p ?o .`

/** Binds `variable` to a label of `subject`, preferring English or untagged over other languages. */
const preferredLabel = (subject: string, variable: string) =>
  `OPTIONAL { ${subject} rdfs:label ${variable}En FILTER(LANG(${variable}En) IN ("en", "")) }
    OPTIONAL { ${subject} rdfs:label ${variable}Any }
    BIND(COALESCE(${variable}En, ${variable}Any) AS ${variable})`

/** Roots of a run's context: steps, what they used, sources, measurements and (optionally) data. */
function runRoots(run: string, withData = true) {
  return `
    { BIND(${run} AS ?root) }
    UNION { ${run} dct:isPartOf ?root }
    UNION { ${run} dct:isPartOf/dct:isPartOf ?root }
    UNION { ${run} prov:wasDerivedFrom ?root }
    UNION { ?root wild:inWorkflowInstance ${run} }
    UNION { ?instance wild:inWorkflowInstance ${run} ; prov:used ?root }
    ${added().runRoots?.(run) ?? ''}
    UNION { ?root sosa:hasFeatureOfInterest ${run} }
    UNION { ?instance wild:inWorkflowInstance ${run} . ?root sosa:hasFeatureOfInterest ?instance }
    ${
      withData
        ? `UNION { ?root dct:isPartOf ${run} }
    UNION { ?observation dct:isPartOf ${run} ; sosa:hasResult ?root . FILTER(isIRI(?root)) }
    UNION { ?series dct:isPartOf ${run} . ?root dcat:inSeries ?series }`
        : ''
    }`
}
const NOT_RECORDED = ''
export const str = (b: Binding, key: string) => b[key]?.value ?? NOT_RECORDED
const numberLiteral = (text: string) => {
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text.trim())) throw new Error('Enter a plain number.')
  return text.trim()
}

export class KnowledgeRepository {
  constructor(
    readonly queryEndpoint = '/sparql',
    readonly updateEndpoint = '/update',
    private fetcher: typeof fetch = (input, init) => globalThis.fetch(input, init),
  ) {}
  private async request(body: URLSearchParams, accept: string, update = false) {
    const response = await this.fetcher(update ? this.updateEndpoint : this.queryEndpoint, {
      method: 'POST',
      headers: { Accept: accept, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok)
      throw new Error(
        'The knowledge graph request failed (' +
          response.status +
          '). Check the connection and try again.',
      )
    return response
  }

  // Generic requests

  async select(query: string): Promise<Binding[]> {
    const response = await this.request(
      new URLSearchParams({ query: prefixes() + '\n' + query }),
      'application/sparql-results+json',
    )
    return ((await response.json()) as { results: { bindings: Binding[] } }).results.bindings
  }
  async construct(query: string): Promise<Store> {
    const response = await this.request(
      new URLSearchParams({ query: prefixes() + '\n' + query }),
      'text/turtle',
    )
    return parse(await response.text())
  }
  async ask(query: string): Promise<boolean> {
    const response = await this.request(
      new URLSearchParams({ query: prefixes() + '\n' + query }),
      'application/sparql-results+json',
    )
    return ((await response.json()) as { boolean: boolean }).boolean
  }

  // Writes. No view writes yet; new records, run planning and datasets will build on these.

  /** Sends a SPARQL update to /update (proxied by nginx; credentials stay server-side). */
  async update(update: string): Promise<void> {
    await this.request(
      new URLSearchParams({ update: prefixes() + '\n' + update }),
      'application/json',
      true,
    )
  }
  /**
   * Inserts a validated graph only while `guard` (graph patterns, usually FILTER NOT EXISTS)
   * holds, then confirms the write with an ASK. Repeating the same request cannot duplicate
   * resources; a false result means the guard prevented the write.
   */
  async guardedInsert(graph: Store, guard: string): Promise<boolean> {
    const triples = serialize(graph)
    await this.update(`INSERT { ${triples} } WHERE { ${guard} }`)
    return this.ask(`ASK { ${triples} }`)
  }

  // Reference context: process, measurement setup, parameters, studies

  async getReferenceGraph(): Promise<Store> {
    return this.construct(`CONSTRUCT { ?s ?p ?o } WHERE {
      {
        ?root a ?type .
        VALUES ?type { wild:WorkflowModel wild:AtomicActivity wild:SequentialActivity wild:ParallelActivity
          ssn:Input ssn:System sosa:Sensor sosa:Platform sosa:ObservableProperty prov:Plan ${(added().referenceTypes ?? []).join(' ')}
          rdf:Property rdfs:Class owl:Ontology }
      }
      UNION { ?study a prov:Plan ; dct:isPartOf ?root }
      UNION { ?root ssn:hasInput ?input }
      ${closure()}
    }`)
  }
  async stats(): Promise<Record<string, number>> {
    const rows = await this.select(`SELECT ?kind (COUNT(DISTINCT ?entity) AS ?count) WHERE {
      { ?entity a wild:WorkflowInstance . BIND("runs" AS ?kind) }
      UNION { ?run a wild:WorkflowInstance ; dct:isPartOf ?entity . ?entity a prov:Plan . BIND("studies" AS ?kind) }
      ${added().stats ?? ''}
      UNION { ?entity a dcat:Dataset . FILTER EXISTS { ?entity dcat:inSeries ?series }
        BIND("datasets" AS ?kind) }
      UNION { ?observation sosa:hasResult ?entity . ?entity a dcat:Dataset . BIND("datasets" AS ?kind) }
      UNION { ?entity a sosa:Sensor . BIND("sensors" AS ?kind) }
    } GROUP BY ?kind`)
    return Object.fromEntries(rows.map((b) => [b.kind!.value, Number(b.count!.value)]))
  }

  // Runs (CQ1) and their context (CQ2–CQ5, CQ8)

  async listRuns(filters: Filters = {}, pageSize = 20): Promise<Page<RunSummary>> {
    const size = Math.max(1, Math.min(200, pageSize))
    const { patterns = '', variables = [], searchVariables = [] } = added().runs ?? {}
    const constraints = [...(added().runConstraints?.(filters) ?? [])]
    for (const key of ['study', 'campaign', 'model'] as const)
      if (filters[key]) constraints.push(`FILTER(?${key} = ${safeIri(filters[key])})`)
    if (filters.source)
      constraints.push(`FILTER EXISTS { ?uri prov:wasDerivedFrom ${safeIri(filters.source)} }`)
    if (filters.search)
      constraints.push(
        `FILTER(CONTAINS(LCASE(CONCAT(${['label', 'trial', ...searchVariables].map((v) => `STR(COALESCE(?${v}, ""))`).join(', " ", ')})), LCASE(${textLiteral(filters.search)})))`,
      )
    if (filters.from) constraints.push(`FILTER(STR(?date) >= ${textLiteral(filters.from)})`)
    if (filters.to)
      constraints.push(`FILTER(SUBSTR(STR(?date), 1, 10) <= ${textLiteral(filters.to)})`)
    const where = `?uri a wild:WorkflowInstance .
      OPTIONAL { ?uri rdfs:label ?label } OPTIONAL { ?uri dct:identifier ?trial }
      OPTIONAL { ?uri dct:date ?date } OPTIONAL { ?uri wild:hasState ?state }
      OPTIONAL { ?uri wild:workflowInstanceOf ?model . OPTIONAL { ?model rdfs:label ?modelLabel } }
      OPTIONAL { ?uri dct:isPartOf ?study . ?study a prov:Plan . ${preferredLabel('?study', '?studyLabel')}
        OPTIONAL { ?study dct:isPartOf ?campaign . ${preferredLabel('?campaign', '?campaignLabel')} } }
      ${patterns}
      ${constraints.join('\n')}`
    const [rows, count] = await Promise.all([
      this.select(`SELECT ?uri (SAMPLE(?label) AS ?l) (SAMPLE(?trial) AS ?t) (SAMPLE(?date) AS ?d)
        (SAMPLE(?state) AS ?st) (SAMPLE(?model) AS ?m) (SAMPLE(?modelLabel) AS ?ml)
        (SAMPLE(?study) AS ?s) (SAMPLE(?studyLabel) AS ?sl) (SAMPLE(?campaign) AS ?c) (SAMPLE(?campaignLabel) AS ?cl)
        ${variables.map((v) => `(SAMPLE(?${v}) AS ?extra_${v})`).join(' ')}
        (SAMPLE(?datasets) AS ?ds)
        WHERE { ${where}
          OPTIONAL { SELECT ?uri (COUNT(DISTINCT ?dataset) AS ?datasets) WHERE {
            { ?series dct:isPartOf ?uri ; a dcat:DatasetSeries . ?dataset dcat:inSeries ?series }
            UNION { ?observation dct:isPartOf ?uri ; sosa:hasResult ?dataset . ?dataset a dcat:Dataset }
          } GROUP BY ?uri }
        }
        GROUP BY ?uri ORDER BY DESC(STR(?d)) DESC(STR(?t)) STR(?uri)
        LIMIT ${size} OFFSET ${Math.max(0, filters.page ?? 0) * size}`),
      this.select(`SELECT (COUNT(DISTINCT ?uri) AS ?total) WHERE { ${where} }`),
    ])
    return {
      total: Number(count[0]?.total?.value ?? 0),
      items: rows.map((b) => ({
        uri: b.uri!.value,
        label: b.l?.value ?? compact(b.uri!.value),
        trial: str(b, 't'),
        date: str(b, 'd'),
        state: str(b, 'st'),
        model: str(b, 'm'),
        modelLabel: str(b, 'ml'),
        study: str(b, 's'),
        studyLabel: str(b, 'sl'),
        campaign: str(b, 'c'),
        campaignLabel: str(b, 'cl'),
        datasetCount: Number(b.ds?.value ?? 0),
        extra: Object.fromEntries(variables.map((v) => [v, str(b, 'extra_' + v)])),
      })),
    }
  }
  async getRunContext(uri: string): Promise<Store> {
    return this.construct(`CONSTRUCT { ?s ?p ?o } WHERE {
      ${runRoots(safeIri(uri))}
      ${closure()}
    }`)
  }

  // Datasets (CQ5, CQ9) and their context (CQ6, CQ7)

  async listDatasets(filters: Filters = {}, pageSize = 25): Promise<Page<DatasetSummary>> {
    const size = Math.max(1, Math.min(200, pageSize))
    const constraints = [...(added().datasetConstraints?.(filters) ?? [])]
    for (const key of ['sensor', 'property', 'quantityKind'] as const)
      if (filters[key]) constraints.push(`FILTER(?${key} = ${safeIri(filters[key])})`)
    if (filters.run) {
      const run = safeIri(filters.run)
      constraints.push(`FILTER(?run = ${run} || EXISTS { ${run} prov:wasDerivedFrom ?uri })`)
    }
    if (filters.study)
      constraints.push(
        `FILTER(BOUND(?run) && EXISTS { ?run dct:isPartOf ${safeIri(filters.study)} })`,
      )
    if (filters.host)
      constraints.push(
        `FILTER(BOUND(?host) && EXISTS { ${safeIri(filters.host)} ssn:hasSubSystem* ?host })`,
      )
    if (filters.step)
      constraints.push(
        `FILTER(BOUND(?sensor) && EXISTS { ?sensor vpd:hasRelevanceDuringActivity ${safeIri(filters.step)} })`,
      )
    if (filters.media)
      constraints.push(
        `FILTER EXISTS { ?uri dcat:distribution/dcat:mediaType ?wanted . FILTER(STR(?wanted) = ${textLiteral(filters.media)}) }`,
      )
    // A channel is a dataset from a sensor or from a series. VPD-AP does not ask for a series.
    if (filters.kind === 'channel') constraints.push('FILTER(BOUND(?series) || BOUND(?sensor))')
    if (filters.kind === 'series') constraints.push('FILTER EXISTS { ?uri a dcat:DatasetSeries }')
    if (filters.kind === 'dataset')
      constraints.push(
        'FILTER(!BOUND(?series) && !BOUND(?sensor) && NOT EXISTS { ?uri a dcat:DatasetSeries })',
      )
    if (filters.parameter) {
      const operator =
        ({ '>=': '>=', '<=': '<=' } as Record<string, string>)[filters.operator ?? ''] ?? '='
      const text = filters.value?.trim() ?? ''
      const comparison = !text
        ? ''
        : /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)
          ? `?settingValue ${operator} ${numberLiteral(text)}`
          : `STR(?settingValue) = ${textLiteral(text)}`
      // CQ9: a setting of the step during which the dataset's sensor is relevant, in the same run.
      constraints.push(`FILTER(BOUND(?sensor) && BOUND(?run) && EXISTS {
        ?sensor vpd:hasRelevanceDuringActivity ?relevant .
        ?relevantStep wild:inWorkflowInstance ?run ; wild:activityInstanceOf ?relevant ; prov:used ?setting .
        ?setting vpd:parameter ${safeIri(filters.parameter)} .
        { ?setting qudt:value ?settingValue } UNION { ?setting rdf:value ?settingValue }
        ${comparison ? `FILTER(${comparison})` : ''}
      })`)
    }
    if (filters.search)
      constraints.push(
        `FILTER(CONTAINS(LCASE(CONCAT(STR(COALESCE(?title, "")), " ", STR(COALESCE(?description, "")), " ", STR(COALESCE(?sensorLabel, "")))), LCASE(${textLiteral(filters.search)})))`,
      )
    const where = `{ ?uri a dcat:Dataset } UNION { ?uri a dcat:DatasetSeries }
      OPTIONAL { ?uri dct:title ?title } OPTIONAL { ?uri dct:description ?description }
      OPTIONAL { ?uri dcat:inSeries ?series .
        OPTIONAL { ?series dct:isPartOf ?seriesRun . OPTIONAL { ?seriesRun dct:identifier ?seriesTrial } } }
      OPTIONAL { ?uri dct:isPartOf ?ownRun . ?ownRun a wild:WorkflowInstance .
        OPTIONAL { ?ownRun dct:identifier ?ownTrial } }
      OPTIONAL { ?uri prov:wasGeneratedBy ?observation .
        OPTIONAL { ?observation dct:isPartOf ?observationRun .
          OPTIONAL { ?observationRun dct:identifier ?observationTrial } }
        OPTIONAL { ?observation sosa:observedProperty ?property .
          OPTIONAL { ?property rdfs:label ?propertyLabel } }
        OPTIONAL { ?observation sosa:madeBySensor ?sensor . OPTIONAL { ?sensor rdfs:label ?sensorLabel }
          OPTIONAL { ?sensor sosa:isHostedBy ?host . OPTIONAL { ?host rdfs:label ?hostLabel } }
          OPTIONAL { ?sensor vpd:hasRelevanceDuringActivity ?step } } }
      OPTIONAL { ?uri qudt:hasQuantityKind ?quantityKind } OPTIONAL { ?uri qudt:hasUnit ?unit }
      OPTIONAL { ?uri dcat:distribution/dcat:mediaType ?media }
      BIND(COALESCE(?observationRun, ?seriesRun, ?ownRun) AS ?run)
      BIND(COALESCE(?observationTrial, ?seriesTrial, ?ownTrial) AS ?trial)
      ${constraints.join('\n')}`
    const [rows, count] = await Promise.all([
      this.select(`SELECT ?uri (SAMPLE(?title) AS ?t) (SAMPLE(?run) AS ?r) (SAMPLE(?trial) AS ?tr)
        (SAMPLE(?sensor) AS ?se) (SAMPLE(?sensorLabel) AS ?sel) (SAMPLE(?host) AS ?h) (SAMPLE(?hostLabel) AS ?hl)
        (SAMPLE(?property) AS ?p) (SAMPLE(?propertyLabel) AS ?pl) (SAMPLE(?quantityKind) AS ?qk) (SAMPLE(?unit) AS ?u)
        (GROUP_CONCAT(DISTINCT STR(?step); separator=" ") AS ?steps) (GROUP_CONCAT(DISTINCT STR(?media); separator=", ") AS ?me)
        (SAMPLE(?series) AS ?ser) (SAMPLE(?isSeries) AS ?isSer)
        WHERE { ${where} BIND(EXISTS { ?uri a dcat:DatasetSeries } AS ?isSeries) }
        GROUP BY ?uri ORDER BY STR(?r) STR(?uri)
        LIMIT ${size} OFFSET ${Math.max(0, filters.page ?? 0) * size}`),
      this.select(`SELECT (COUNT(DISTINCT ?uri) AS ?total) WHERE { ${where} }`),
    ])
    return {
      total: Number(count[0]?.total?.value ?? 0),
      items: rows.map((b) => {
        const kind: DatasetKind =
          b.isSer?.value === 'true' ? 'series' : b.ser || b.se ? 'channel' : 'dataset'
        return {
          uri: b.uri!.value,
          label: b.t?.value ?? compact(b.uri!.value),
          kind,
          run: str(b, 'r'),
          trial: str(b, 'tr'),
          sensor: str(b, 'se'),
          sensorLabel: str(b, 'sel'),
          host: str(b, 'h'),
          hostLabel: str(b, 'hl'),
          property: str(b, 'p'),
          propertyLabel: str(b, 'pl'),
          quantityKind: str(b, 'qk'),
          unit: str(b, 'u'),
          steps: str(b, 'steps').split(' ').filter(Boolean),
          media: str(b, 'me'),
        }
      }),
    }
  }
  /** Values offered by the dataset filters that are not part of the reference graph. */
  async datasetFacets(): Promise<{ quantityKinds: string[]; media: string[] }> {
    const rows = await this.select(`SELECT DISTINCT ?kind ?value WHERE {
      { ?d a dcat:Dataset ; qudt:hasQuantityKind ?value . BIND("quantityKind" AS ?kind) }
      UNION { ?d prov:wasGeneratedBy/sosa:madeBySensor ?sensor ; dcat:distribution/dcat:mediaType ?value .
        BIND("media" AS ?kind) }
      UNION { ?d a dcat:Dataset ; dcat:inSeries ?series ; dcat:distribution/dcat:mediaType ?value . BIND("media" AS ?kind) }
    } ORDER BY ?kind STR(?value)`)
    const of = (kind: string) =>
      rows.filter((b) => b.kind!.value === kind).map((b) => b.value!.value)
    return { quantityKinds: of('quantityKind'), media: of('media') }
  }
  /** The run a dataset belongs to: through its observation, its series, or directly. */
  async datasetRun(uri: string): Promise<string> {
    const dataset = safeIri(uri)
    const rows = await this.select(`SELECT ?run WHERE {
      { ${dataset} prov:wasGeneratedBy/dct:isPartOf ?run }
      UNION { ${dataset} dcat:inSeries/dct:isPartOf ?run }
      UNION { ${dataset} dct:isPartOf ?run }
      ?run a wild:WorkflowInstance .
    } LIMIT 1`)
    return rows[0]?.run?.value ?? ''
  }
  /**
   * A dataset with its series, observation, sensor and the context of its run (steps and what
   * they used). One CONSTRUCT keeps a single identity for every blank node.
   */
  async getDatasetContext(uri: string): Promise<Store> {
    const dataset = safeIri(uri)
    const run = await this.datasetRun(uri)
    return this.construct(`CONSTRUCT { ?s ?p ?o } WHERE {
      { BIND(${dataset} AS ?root) }
      UNION { ${dataset} prov:wasGeneratedBy ?root }
      UNION { ${dataset} prov:wasGeneratedBy/sosa:madeBySensor ?root }
      UNION { ${dataset} prov:wasGeneratedBy/sosa:hasFeatureOfInterest ?root }
      UNION { ${dataset} (prov:wasDerivedFrom|prov:hadPrimarySource|dcat:inSeries)+ ?root }
      ${run ? 'UNION ' + runRoots(safeIri(run), false) : ''}
      ${closure()}
    }`)
  }

  // Measurement setup

  /** Channel datasets recorded by one sensor, across runs. */
  async datasetsOfSensor(uri: string, pageSize = 100) {
    return this.listDatasets({ sensor: uri }, pageSize)
  }

  // Any resource

  async getEntityMetadata(uri: string, incomingPage = 0): Promise<Store> {
    const entity = safeIri(uri)
    return this
      .construct(`CONSTRUCT { ?s ?p ?o . ?related ?incoming ${entity} . ?related rdfs:label ?label . ?related dct:title ?title }
      WHERE {
        { ${closure(entity)} }
        UNION { { SELECT ?related ?incoming WHERE { ?related ?incoming ${entity} } ORDER BY STR(?related) STR(?incoming) LIMIT 50 OFFSET ${Math.max(0, incomingPage) * 50} }
          OPTIONAL { ?related rdfs:label ?label } OPTIONAL { ?related dct:title ?title }
        }
      }`)
  }
}
export const repository = new KnowledgeRepository()
