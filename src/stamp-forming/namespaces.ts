import { NS as CORE } from '../domain/rdf'

export const BASE = 'http://purl.org/for/'
export const STAMP_FORMING = {
  // Our terms for stamp forming.
  for: 'http://purl.org/for/terms#',
  // Settings of the forming journal (ssn:Input of workflow activities).
  param: 'http://purl.org/for/param#',
  activity: 'http://purl.org/for/activity#',
  workflow: 'http://purl.org/for/workflow#',
  property: 'http://purl.org/for/property#',
  observation: 'http://purl.org/for/observation#',
  gripperframe: 'http://purl.org/for/gripperframe#',
  laminate: 'http://purl.org/for/laminate#',
  // The catalog, its datasets and their sources.
  dossier: 'http://purl.org/for/vpd#',
} as const
export const NS = { ...CORE, ...STAMP_FORMING } as const
