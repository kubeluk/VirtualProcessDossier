import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { vi } from 'vitest'
import type { Component } from 'vue'
import { repository } from '../../src/services/repository'
import { Store } from '../../src/domain/rdf'
import { dataGraph } from '../helpers'

/**
 * Mounts a view against the complete data/ graph: references and record contexts all resolve
 * from the same store, so the view sees what a seeded Fuseki would return.
 */
export async function mountView(view: Component, query: Record<string, string>, path = '/') {
  const graph = await dataGraph()
  vi.spyOn(repository, 'getReferenceGraph').mockResolvedValue(graph)
  for (const method of [
    'getRunContext',
    'getDatasetContext',
    'getLaminate',
    'getEntityMetadata',
  ] as const)
    vi.spyOn(repository, method).mockResolvedValue(new Store())
  vi.spyOn(repository, 'listRuns').mockResolvedValue({ items: [], total: 0 })
  vi.spyOn(repository, 'listDatasets').mockResolvedValue({ items: [], total: 0 })
  const update = vi.spyOn(repository, 'update')
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: view }],
  })
  await router.push({ path, query })
  const wrapper = mount(view, {
    global: { plugins: [createPinia(), router], stubs: { AllMetadata: true } },
  })
  await flushPromises()
  return { wrapper, router, update }
}
