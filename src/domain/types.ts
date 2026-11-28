export interface RunSummary {
  uri: string
  label: string
  trial: string
  date: string
  state: string
  study: string
  studyLabel: string
  campaign: string
  campaignLabel: string
  model: string
  modelLabel: string
  laminate: string
  panel: string
  material: string
  datasetCount: number
}
export type DatasetKind = 'channel' | 'series' | 'dataset'
export interface DatasetSummary {
  uri: string
  label: string
  kind: DatasetKind
  run: string
  trial: string
  sensor: string
  sensorLabel: string
  host: string
  hostLabel: string
  property: string
  propertyLabel: string
  quantityKind: string
  unit: string
  steps: string[]
  media: string
}
export interface LaminateSummary {
  uri: string
  identifier: string
  material: string
  layup: string
  plies: number
  film: boolean
  runs: string[]
  trials: string[]
}
export interface Filters {
  search?: string
  study?: string
  campaign?: string
  model?: string
  laminate?: string
  run?: string
  from?: string
  to?: string
  kind?: string
  sensor?: string
  host?: string
  property?: string
  quantityKind?: string
  step?: string
  media?: string
  /** CQ9: a setting used by the step the dataset is relevant in. */
  parameter?: string
  operator?: string
  value?: string
  /** Runs derived from this source dataset (the journal). */
  source?: string
  /** CQ9: only data on laminates with a film ply. */
  film?: string
  page?: number
}
export interface Page<T> {
  items: T[]
  total: number
}
export interface ActivityNode {
  uri: string
  label: string
  type: 'atomic' | 'sequential' | 'parallel'
  children: ActivityNode[]
}
