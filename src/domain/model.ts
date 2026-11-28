import {
  NS,
  BASE,
  n,
  value,
  object,
  objects,
  subjects,
  list,
  label,
  isType,
  unit,
  parseDateTime,
} from './rdf'
import type { Store, Term } from './rdf'
import type { ActivityNode } from './types'

// Process (workflow model and its instances)

export function workflowTree(g: Store, model: string): ActivityNode | undefined {
  const root = object(g, model, NS.wild + 'hasBehaviour')
  if (!root) return undefined
  function build(node: Term, ancestors: Set<string>): ActivityNode {
    if (ancestors.has(node.value)) throw new Error('The process definition contains a cycle.')
    const next = new Set(ancestors).add(node.value)
    return {
      uri: node.value,
      label: label(g, node),
      type: isType(g, node, NS.wild + 'SequentialActivity')
        ? 'sequential'
        : isType(g, node, NS.wild + 'ParallelActivity')
          ? 'parallel'
          : 'atomic',
      children: list(g, object(g, node, NS.wild + 'hasChildActivities')).map((child) =>
        build(child, next),
      ),
    }
  }
  return build(root, new Set())
}
export function flatten(root: ActivityNode): ActivityNode[] {
  return [root, ...root.children.flatMap(flatten)]
}
export function describeState(iri: string): string {
  const states: Record<string, string> = {
    initialized: 'Initialized',
    done: 'Completed',
    active: 'Active',
  }
  return iri ? (states[iri.replace(NS.wild, '')] ?? iri.replace(NS.wild, '')) : 'Not recorded'
}

export const runInstances = (g: Store, run: string): Term[] =>
  subjects(g, NS.wild + 'inWorkflowInstance', run).filter((t) =>
    isType(g, t, NS.wild + 'ActivityInstance'),
  )
export const instanceFor = (g: Store, run: string, activity: string): Term | undefined =>
  runInstances(g, run).find((t) => value(g, t, NS.wild + 'activityInstanceOf') === activity)

export interface Step {
  uri: string
  activity: string
  label: string
  start: string
  end: string
  state: string
}
export function readStep(g: Store, instance: Term | string): Step {
  const activity = value(g, instance, NS.wild + 'activityInstanceOf')
  return {
    uri: typeof instance === 'string' ? instance : instance.value,
    activity,
    label: activity ? label(g, activity) : label(g, instance),
    start: value(g, instance, NS.prov + 'startedAtTime'),
    end: value(g, instance, NS.prov + 'endedAtTime'),
    state: value(g, instance, NS.wild + 'hasState'),
  }
}
export const isTimed = (step: Step) =>
  Number.isFinite(parseDateTime(step.start)) && Number.isFinite(parseDateTime(step.end))

/** The machine that implements an activity of the workflow model. */
export const machineOf = (g: Store, activity: string) =>
  value(g, activity, NS.ssn + 'implementedBy')

// Run context

export function runStudy(g: Store, run: string): { study: string; campaign: string } {
  const parents = objects(g, run, NS.dct + 'isPartOf')
  const study = parents.find((t) => isType(g, t, NS.prov + 'Plan')) ?? parents[0]
  return { study: study?.value ?? '', campaign: value(g, study, NS.dct + 'isPartOf') }
}

/** The laminate is the entity the load step used (CQ1, CQ4). */
export function runLaminate(g: Store, run: string): string {
  const instances = runInstances(g, run).sort(
    (a, b) =>
      Number(value(g, b, NS.wild + 'activityInstanceOf') === NS.activity + 'load') -
      Number(value(g, a, NS.wild + 'activityInstanceOf') === NS.activity + 'load'),
  )
  for (const instance of instances)
    for (const used of objects(g, instance, NS.prov + 'used'))
      if (isType(g, used, NS.for + 'Laminate') || used.value.startsWith(BASE + 'laminate/'))
        return used.value
  return ''
}

const runObservations = (g: Store, run: string) =>
  subjects(g, NS.dct + 'isPartOf', run).filter((t) => isType(g, t, NS.sosa + 'Observation'))

/** Times are relative to the start of logging: the earliest channel observation of the run. */
export function loggingStart(g: Store, run: string): number {
  const starts = runObservations(g, run)
    .map((o) => parseDateTime(value(g, o, NS.prov + 'startedAtTime')))
    .filter(Number.isFinite)
  if (!starts.length)
    starts.push(
      ...runInstances(g, run)
        .map((t) => parseDateTime(value(g, t, NS.prov + 'startedAtTime')))
        .filter(Number.isFinite),
    )
  return starts.length ? Math.min(...starts) : NaN
}
export function loggingEnd(g: Store, run: string): number {
  const ends = [...runObservations(g, run), ...runInstances(g, run)]
    .map((o) => parseDateTime(value(g, o, NS.prov + 'endedAtTime')))
    .filter(Number.isFinite)
  return ends.length ? Math.max(...ends) : NaN
}

// Settings

export interface ProfilePoint {
  position: string
  positionUnit: string
  speed: string
  speedUnit: string
}
export interface Setting {
  uri: string
  parameter: string
  label: string
  value: string
  unit: string
  numeric: boolean
  gripper: string
  referencePoint: string
  profile: ProfilePoint[]
  sources: string[]
}
const unitOf = (g: Store, s: Term | undefined) => {
  const iri = value(g, s, NS.qudt + 'unit') || value(g, s, NS.qudt + 'hasUnit')
  return iri ? unit(iri) : ''
}
export function readSetting(g: Store, setting: Term | string): Setting {
  const numeric = value(g, setting, NS.qudt + 'numericValue')
  let profile: ProfilePoint[] = []
  try {
    profile = list(g, object(g, setting, NS.for + 'profile')).map((point) => {
      const position = object(g, point, NS.for + 'position')
      const speed = object(g, point, NS.for + 'speed')
      return {
        position: value(g, position, NS.qudt + 'numericValue'),
        positionUnit: unitOf(g, position),
        speed: value(g, speed, NS.qudt + 'numericValue'),
        speedUnit: unitOf(g, speed),
      }
    })
  } catch {
    // A malformed list stays visible through the raw value and the metadata view.
  }
  const parameter = value(g, setting, NS.for + 'parameter')
  return {
    uri: typeof setting === 'string' ? setting : setting.value,
    parameter,
    label: parameter ? label(g, parameter) : label(g, setting),
    value: numeric !== '' ? numeric : value(g, setting, NS.rdf + 'value'),
    unit: unitOf(g, typeof setting === 'string' ? n(setting) : setting),
    numeric: numeric !== '',
    gripper: value(g, setting, NS.for + 'gripper'),
    referencePoint: value(g, setting, NS.for + 'referencePoint'),
    profile,
    sources: objects(g, setting, NS.dct + 'source').map((t) => t.value),
  }
}
export const trailingNumber = (iri: string) => Number(iri.match(/(\d+)\D*$/)?.[1] ?? NaN)
function compareSettings(a: Setting, b: Setting) {
  if (!a.gripper !== !b.gripper) return a.gripper ? 1 : -1
  if (a.gripper && b.gripper) return trailingNumber(a.gripper) - trailingNumber(b.gripper)
  return a.label.localeCompare(b.label)
}
/** Settings an activity instance used (CQ3), gripper settings last and in gripper order. */
export function settingsOf(g: Store, instance: Term | string | undefined): Setting[] {
  if (!instance) return []
  return objects(g, instance, NS.prov + 'used')
    .filter((t) => isType(g, t, NS.for + 'Setting') || !!object(g, t, NS.for + 'parameter'))
    .map((t) => readSetting(g, t))
    .sort(compareSettings)
}

export interface GripperPosition {
  gripper: string
  number: number
  side: 'right' | 'left' | 'top' | 'bottom' | ''
  offset: number
  unit: string
  setting: string
}
export function gripperPositions(settings: Setting[]): GripperPosition[] {
  return settings
    .filter((s) => s.parameter === NS.param + 'gripperPosition' && s.gripper && s.numeric)
    .map((s) => {
      const side = s.referencePoint.match(/side-(right|left|top|bottom)$/)?.[1] ?? ''
      return {
        gripper: s.gripper,
        number: trailingNumber(s.gripper),
        side: side as GripperPosition['side'],
        offset: Number(s.value),
        unit: s.unit,
        setting: s.uri,
      }
    })
    .sort((a, b) => a.number - b.number)
}

// Data in context

export interface Channel {
  uri: string
  title: string
  name: string
  observation: string
  sensor: string
  host: string
  property: string
  feature: string
  unit: string
  quantityKind: string
  media: string
  downloads: string[]
  series: string
  activities: string[]
}
export function downloads(g: Store, entity: Term | string | undefined): string[] {
  if (!entity) return []
  return [
    ...new Set(
      objects(g, entity, NS.dcat + 'distribution').flatMap((d) => [
        ...objects(g, d, NS.dcat + 'downloadURL').map((t) => t.value),
        ...objects(g, d, NS.dcat + 'accessURL').map((t) => t.value),
      ]),
    ),
  ]
}
export function mediaType(g: Store, entity: Term | string | undefined): string {
  if (!entity) return ''
  return (
    value(g, entity, NS.dcat + 'mediaType') ||
    objects(g, entity, NS.dcat + 'distribution')
      .map((d) => value(g, d, NS.dcat + 'mediaType'))
      .find(Boolean) ||
    ''
  )
}
export function readDataset(g: Store, dataset: Term | string): Channel {
  const observation =
    value(g, dataset, NS.prov + 'wasGeneratedBy') ||
    subjects(g, NS.sosa + 'hasResult', dataset)[0]?.value ||
    ''
  const sensor = value(g, observation || undefined, NS.sosa + 'madeBySensor')
  const title = value(g, dataset, NS.dct + 'title') || label(g, dataset)
  const quantityUnit = value(g, dataset, NS.qudt + 'unit')
  return {
    uri: typeof dataset === 'string' ? dataset : dataset.value,
    title,
    name: title.includes(' – ') ? title.slice(title.lastIndexOf(' – ') + 3) : title,
    observation,
    sensor,
    host: value(g, sensor || undefined, NS.sosa + 'isHostedBy'),
    property:
      value(g, observation || undefined, NS.sosa + 'observedProperty') ||
      value(g, sensor || undefined, NS.sosa + 'observes'),
    feature: value(g, observation || undefined, NS.sosa + 'hasFeatureOfInterest'),
    unit: quantityUnit ? unit(quantityUnit) : '',
    quantityKind: value(g, dataset, NS.qudt + 'hasQuantityKind'),
    media: mediaType(g, dataset),
    downloads: downloads(g, dataset),
    series: value(g, dataset, NS.dcat + 'inSeries'),
    activities: sensor
      ? objects(g, sensor, NS.for + 'hasRelevanceDuringActivity').map((t) => t.value)
      : [],
  }
}
/** The run a dataset belongs to: through its observation, its series, or directly. */
export function datasetRun(g: Store, dataset: Term | string): string {
  const observation = readDataset(g, dataset).observation
  return (
    value(g, observation || undefined, NS.dct + 'isPartOf') ||
    value(g, value(g, dataset, NS.dcat + 'inSeries') || undefined, NS.dct + 'isPartOf') ||
    objects(g, dataset, NS.dct + 'isPartOf').find((t) => isType(g, t, NS.wild + 'WorkflowInstance'))
      ?.value ||
    ''
  )
}
export interface RunData {
  journals: string[]
  series: string[]
  channels: Channel[]
}
/** The journal, the source exports and their channels (CQ5). */
export function runData(g: Store, run: string): RunData {
  const series = subjects(g, NS.dct + 'isPartOf', run)
    .filter((t) => isType(g, t, NS.dcat + 'DatasetSeries'))
    .map((t) => t.value)
  const channels = new Set<string>()
  for (const s of series)
    for (const d of subjects(g, NS.dcat + 'inSeries', s)) channels.add(d.value)
  for (const o of runObservations(g, run))
    for (const d of objects(g, o, NS.sosa + 'hasResult'))
      if (isType(g, d, NS.dcat + 'Dataset')) channels.add(d.value)
  return {
    journals: objects(g, run, NS.prov + 'wasDerivedFrom')
      .filter((t) => isType(g, t, NS.dcat + 'Dataset'))
      .map((t) => t.value),
    series: series.sort(),
    channels: [...channels].sort().map((d) => readDataset(g, d)),
  }
}

export interface Slice {
  activity: string
  label: string
  instance: string
  start: string
  end: string
  /** Seconds from the start of logging. */
  from: number
  to: number
}
/** The meaningful time slices of a channel: its sensor's relevant steps in this run (CQ7, CQ8). */
export function relevantSlices(g: Store, run: string, channel: Channel): Slice[] {
  const t0 = loggingStart(g, run)
  return channel.activities.map((activity) => {
    const instance = instanceFor(g, run, activity)
    const step = instance ? readStep(g, instance) : undefined
    return {
      activity,
      label: label(g, activity),
      instance: instance?.value ?? '',
      start: step?.start ?? '',
      end: step?.end ?? '',
      from: (parseDateTime(step?.start) - t0) / 1000,
      to: (parseDateTime(step?.end) - t0) / 1000,
    }
  })
}
export const datasetsOfStep = (g: Store, run: string, activity: string) =>
  runData(g, run).channels.filter((c) => c.activities.includes(activity))

/** Settings of the steps a channel is relevant in; gripper settings only for its own gripper (CQ7). */
export function settingsForChannel(g: Store, run: string, channel: Channel) {
  return relevantSlices(g, run, channel).map((slice) => ({
    slice,
    settings: settingsOf(g, slice.instance || undefined).filter(
      (s) => !s.gripper || s.gripper === channel.host,
    ),
  }))
}

export interface Measurement {
  uri: string
  property: string
  feature: string
  value: string
  unit: string
  sources: string[]
}
/** Values the operator read off and wrote into the journal (not channel data). */
export function journalMeasurements(g: Store, run: string): Measurement[] {
  const features = new Set([run, ...runInstances(g, run).map((t) => t.value)])
  return subjects(g, NS.rdf + 'type', NS.sosa + 'Observation')
    .filter((o) => features.has(value(g, o, NS.sosa + 'hasFeatureOfInterest')))
    .flatMap((o) =>
      objects(g, o, NS.sosa + 'hasResult')
        .filter((r) => !isType(g, r, NS.dcat + 'Dataset'))
        .map((result) => ({
          uri: o.value,
          property: value(g, o, NS.sosa + 'observedProperty'),
          feature: value(g, o, NS.sosa + 'hasFeatureOfInterest'),
          value: value(g, result, NS.qudt + 'numericValue') || value(g, result, NS.qudt + 'value'),
          unit: unitOf(g, result),
          sources: objects(g, o, NS.dct + 'source').map((t) => t.value),
        })),
    )
    .sort((a, b) => a.uri.localeCompare(b.uri))
}

// Provenance

export interface Origin {
  uri: string
  depth: number
  downloads: string[]
  cells: string[]
}
/** Where a piece of context or data comes from (CQ10): its derivation chain with downloads. */
export function provenance(g: Store, entity: string): Origin[] {
  const result: Origin[] = []
  const seen = new Set([entity])
  let frontier = [entity]
  for (let depth = 1; frontier.length && depth < 20; depth++) {
    const next: string[] = []
    for (const node of frontier)
      for (const predicate of [NS.prov + 'wasDerivedFrom', NS.prov + 'hadPrimarySource'])
        for (const origin of objects(g, node, predicate)) {
          if (seen.has(origin.value) || origin.termType !== 'NamedNode') continue
          seen.add(origin.value)
          next.push(origin.value)
          result.push({
            uri: origin.value,
            depth,
            downloads: downloads(g, origin),
            cells: objects(g, origin, NS.dct + 'source').map((t) => t.value),
          })
        }
    frontier = next
  }
  return result
}
export const sourceCells = (g: Store, entity: Term | string | undefined) =>
  entity ? objects(g, entity, NS.dct + 'source').map((t) => t.value) : []

// Timeline

export interface TimelineRow {
  node: ActivityNode
  depth: number
  instance: string
  start: string
  end: string
  from: number
  to: number
}
export interface Timeline {
  rows: TimelineRow[]
  start: number
  span: number
}
/** One row per activity of the model, in composition order, with times relative to logging start. */
export function timeline(g: Store, run: string, root: ActivityNode): Timeline {
  const t0 = loggingStart(g, run)
  const rows: TimelineRow[] = []
  const visit = (node: ActivityNode, depth: number) => {
    const instance = instanceFor(g, run, node.uri)
    const step = instance ? readStep(g, instance) : undefined
    rows.push({
      node,
      depth,
      instance: instance?.value ?? '',
      start: step?.start ?? '',
      end: step?.end ?? '',
      from: (parseDateTime(step?.start) - t0) / 1000,
      to: (parseDateTime(step?.end) - t0) / 1000,
    })
    node.children.forEach((child) => visit(child, depth + 1))
  }
  visit(root, 0)
  const end = loggingEnd(g, run)
  const lastStep = Math.max(0, ...rows.map((r) => r.to).filter(Number.isFinite))
  const span = Math.max(lastStep, Number.isFinite(end) ? (end - t0) / 1000 : 0)
  return { rows, start: t0, span }
}
