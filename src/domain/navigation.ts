import { NS, isType, value } from './rdf'
import type { Store } from './rdf'
import { extension } from '../extension'
import type { RouteLocationRaw } from 'vue-router'

/** The page that explains a resource best; everything else opens the generic metadata view. */
export function entityRoute(uri: string, graph: Store, kind = ''): RouteLocationRaw {
  const is = (type: string) => isType(graph, uri, type)
  if (kind === 'run' || is(NS.wild + 'WorkflowInstance')) return { path: '/run', query: { uri } }
  if (is(NS.wild + 'ActivityInstance')) {
    const run = value(graph, uri, NS.wild + 'inWorkflowInstance')
    const step = value(graph, uri, NS.wild + 'activityInstanceOf')
    if (run) return { path: '/run', query: { uri: run, step } }
  }
  if (kind === 'dataset' || is(NS.dcat + 'Dataset') || is(NS.dcat + 'DatasetSeries'))
    return { path: '/dataset', query: { uri } }
  const added = extension().entityRoute?.(uri, graph, kind)
  if (added) return added
  if (kind === 'process' || is(NS.wild + 'WorkflowModel'))
    return { path: '/process', query: { uri } }
  if (kind === 'study' || (is(NS.prov + 'Plan') && !is(NS.wild + 'WorkflowModel')))
    return { path: '/runs', query: { study: uri } }
  if (
    kind === 'equipment' ||
    [NS.ssn + 'System', NS.sosa + 'Sensor', NS.sosa + 'Platform'].some(is)
  )
    return { path: '/equipment', query: { uri } }
  return { path: '/entity', query: { uri } }
}
