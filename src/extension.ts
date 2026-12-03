import type { Component } from 'vue'
import type { RouteLocationRaw, RouteRecordRaw } from 'vue-router'
import { registerNamespaces, type Store } from './domain/rdf'
import type { Setting } from './domain/model'
import type { Filters, RunSummary } from './domain/types'

/**
 * What a use case adds to the general UI, as its application profile adds to VPD-AP. Every part is
 * optional. The core only reads this; main.ts registers the use case before the app starts.
 */
export interface Extension {
  /** Prefixes for queries and short names, and the start of the use case's own URIs. */
  namespaces?: Record<string, string>
  base?: string

  routes?: RouteRecordRaw[]
  /** Menu entries, each placed behind the core entry with the path `after`. */
  navigation?: (NavigationItem & { after: string })[]
  /** The page that explains a resource of the use case. */
  entityRoute?: (uri: string, graph: Store, kind: string) => RouteLocationRaw | undefined
  stepColor?: (activity: string) => string | undefined

  // Runs and datasets
  /** Props: graph, run. A fact in the header of a run. */
  runFact?: Component
  /** Props: graph, run. */
  runTabs?: { id: string; label: string; component: Component }[]
  /** Props: graph, run. A dt and dd in the context of a dataset. */
  datasetFact?: Component
  /** Props: run (RunSummary). A column of the run list. */
  runColumn?: { label: string; component: Component }
  /** A name for a run without a trial number. */
  runName?: (run: RunSummary) => string

  // Settings
  /** Props: graph, setting. More about one setting, below its value. */
  settingDetail?: Component
  /** Settings that `apartSettings` shows (props: graph, settings) instead of the common table. */
  isApart?: (graph: Store, setting: Setting) => boolean
  apartSettings?: Component
  /** Props: graph, run, settings, detailed. Shown beside the settings of a step. */
  stepPanel?: Component
  hasStepPanel?: (graph: Store, settings: Setting[]) => boolean
  /** Whether a setting concerns the system that hosts a sensor. */
  settingAppliesTo?: (graph: Store, setting: Setting, host: string) => boolean
  channelSettingsNote?: (graph: Store, settings: Setting[], host: string) => string

  // Lists and overview
  /** Filters by a resource, kept in the URL. */
  runFilters?: { key: string; label: string }[]
  datasetFilters?: { key: string; label: string }[]
  /** Yes/no filters of "Find by context". */
  datasetChecks?: { key: string; label: string }[]
  datasetExample?: { label: string; query: Record<string, string> }
  texts?: {
    overview?: string
    runs?: string
    runSearch?: string
    datasets?: string
  }
  overview?: {
    exampleRun?: string
    /** The step whose data serves as the example channel. */
    exampleStep?: string
    /** Placed behind the studies; `stat` is a kind counted by queries.stats. */
    tiles?: { to: string; stat: string; text: string }[]
    runText?: string
    step?: { uri: string; title: string; text: string }
    find?: { query: Record<string, string>; text: string }
  }

  /** Parts of the SPARQL queries in services/repository.ts. */
  queries?: {
    /** Predicates that lead from a record to blank nodes it owns. */
    nested?: string[]
    /** Further classes of the reference graph. */
    referenceTypes?: string[]
    /** UNION branches that bind ?root for the context of a run. */
    runRoots?: (run: string) => string
    /** UNION branches that bind ?entity and ?kind. */
    stats?: string
    runs?: {
      /** Patterns about ?uri, and the variables they bind for the run list. */
      patterns: string
      variables: string[]
      searchVariables: string[]
    }
    runConstraints?: (filters: Filters) => string[]
    /** FILTERs about ?uri and ?run. */
    datasetConstraints?: (filters: Filters) => string[]
  }
}
export interface NavigationItem {
  to: string
  label: string
  icon: string
  match: string[]
}

let current: Extension = {}
export function registerExtension(extension: Extension) {
  current = extension
  registerNamespaces(extension.namespaces ?? {}, extension.base ?? '')
}
export const extension = (): Extension => current
