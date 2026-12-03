import { Store, safeIri, textLiteral } from '../domain/rdf'
import type { Filters, Page } from '../domain/types'
import type { Extension } from '../extension'
import { KnowledgeRepository, closure, repository, str } from '../services/repository'
import type { LaminateSummary } from './laminate'

/** What stamp forming adds to the general queries. */
export const queries: Extension['queries'] = {
  nested: [
    'for:profile',
    'for:position',
    'for:speed',
    'for:fiberOrientation',
    'for:hasFiberMassFraction',
    'for:tapeStack',
  ],
  referenceTypes: ['for:ReferencePoint'],
  runRoots: (run) => `
    UNION { ?instance wild:inWorkflowInstance ${run} ; prov:used ?laminate . ?laminate a for:Laminate .
            ?laminate (prov:wasDerivedFrom|for:hasNeedlePoint)+ ?root . FILTER(isIRI(?root)) }`,
  stats: 'UNION { ?entity a for:Laminate . BIND("laminates" AS ?kind) }',
  runs: {
    patterns: `OPTIONAL { ?load wild:inWorkflowInstance ?uri ; prov:used ?laminate . ?laminate a for:Laminate .
        OPTIONAL { ?laminate dct:identifier ?panel } OPTIONAL { ?laminate rdfs:label ?material } }`,
    variables: ['laminate', 'panel', 'material'],
    searchVariables: ['panel', 'material'],
  },
  runConstraints: (filters) =>
    filters.laminate ? [`FILTER(?laminate = ${safeIri(String(filters.laminate))})`] : [],
  datasetConstraints: (filters) => {
    const constraints: string[] = []
    if (filters.laminate)
      constraints.push(
        `FILTER(BOUND(?run) && EXISTS { ?anyStep wild:inWorkflowInstance ?run ; prov:used ${safeIri(String(filters.laminate))} })`,
      )
    // CQ9: only data on laminates with a film ply.
    if (filters.film === '1')
      constraints.push(`FILTER(BOUND(?run) && EXISTS {
        ?loadStep wild:inWorkflowInstance ?run ; prov:used ?filmLaminate . ?filmLaminate a for:Laminate ;
          prov:wasDerivedFrom/for:tapeStack/rdf:rest*/rdf:first/for:hasFiberMassFraction/qudt:value ?fraction .
        FILTER(?fraction = 0)
      })`)
    return constraints
  },
}

/** Laminates (CQ4). */
export class LaminateRepository {
  constructor(private knowledge: KnowledgeRepository = repository) {}

  async listLaminates(filters: Filters = {}, pageSize = 50): Promise<Page<LaminateSummary>> {
    const size = Math.max(1, Math.min(200, pageSize))
    const constraints: string[] = []
    if (filters.search)
      constraints.push(
        `FILTER(CONTAINS(LCASE(CONCAT(STR(COALESCE(?identifier, "")), " ", STR(COALESCE(?material, "")), " ", STR(COALESCE(?layupLabel, "")))), LCASE(${textLiteral(filters.search)})))`,
      )
    if (filters.film === '1')
      constraints.push(
        `FILTER EXISTS { ?uri prov:wasDerivedFrom/for:tapeStack/rdf:rest*/rdf:first/for:hasFiberMassFraction/qudt:value ?f . FILTER(?f = 0) }`,
      )
    const where = `?uri a for:Laminate .
      OPTIONAL { ?uri dct:identifier ?identifier } OPTIONAL { ?uri rdfs:label ?material }
      OPTIONAL { ?uri prov:wasDerivedFrom ?layup . ?layup a for:Layup . OPTIONAL { ?layup rdfs:label ?layupLabel } }
      ${constraints.join('\n')}`
    const [rows, count] = await Promise.all([
      this.knowledge
        .select(`SELECT ?uri (SAMPLE(?identifier) AS ?id) (SAMPLE(?material) AS ?mat) (SAMPLE(?layupLabel) AS ?lay)
        (SAMPLE(?plyCount) AS ?plies) (SAMPLE(?hasFilm) AS ?film)
        (GROUP_CONCAT(DISTINCT STR(?run); separator=" ") AS ?runs)
        (GROUP_CONCAT(DISTINCT STR(?trial); separator=", ") AS ?trials)
        WHERE { ${where}
          OPTIONAL { SELECT ?uri (COUNT(?cell) AS ?plyCount) WHERE {
            ?uri a for:Laminate ; prov:wasDerivedFrom/for:tapeStack/rdf:rest* ?cell . ?cell rdf:first ?tape } GROUP BY ?uri }
          BIND(EXISTS { ?uri prov:wasDerivedFrom/for:tapeStack/rdf:rest*/rdf:first/for:hasFiberMassFraction/qudt:value ?zero . FILTER(?zero = 0) } AS ?hasFilm)
          OPTIONAL { ?step wild:inWorkflowInstance ?run ; prov:used ?uri . OPTIONAL { ?run dct:identifier ?trial } }
        }
        GROUP BY ?uri ORDER BY LCASE(STR(?id)) STR(?uri)
        LIMIT ${size} OFFSET ${Math.max(0, filters.page ?? 0) * size}`),
      this.knowledge.select(`SELECT (COUNT(DISTINCT ?uri) AS ?total) WHERE { ${where} }`),
    ])
    return {
      total: Number(count[0]?.total?.value ?? 0),
      items: rows.map((b) => ({
        uri: b.uri!.value,
        identifier: str(b, 'id'),
        material: str(b, 'mat'),
        layup: str(b, 'lay'),
        plies: Number(b.plies?.value ?? 0),
        film: b.film?.value === 'true',
        runs: str(b, 'runs').split(' ').filter(Boolean),
        trials: str(b, 'trials').split(', ').filter(Boolean),
      })),
    }
  }
  async getLaminate(uri: string): Promise<Store> {
    const laminate = safeIri(uri)
    return this.knowledge.construct(`CONSTRUCT { ?s ?p ?o } WHERE {
      { BIND(${laminate} AS ?root) }
      UNION { ${laminate} (prov:wasDerivedFrom|for:hasNeedlePoint)+ ?root . FILTER(isIRI(?root)) }
      UNION { ${laminate} for:hasNeedlePoint/for:referencePoint ?root }
      UNION { ${laminate} prov:hadPrimarySource ?root }
      ${closure()}
    }`)
  }
}
export const laminates = new LaminateRepository()
