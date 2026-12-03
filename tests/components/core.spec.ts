// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Component } from 'vue'
import App from '../../src/App.vue'
import DatasetView from '../../src/views/DatasetView.vue'
import DatasetsView from '../../src/views/DatasetsView.vue'
import EquipmentView from '../../src/views/EquipmentView.vue'
import OverviewView from '../../src/views/OverviewView.vue'
import ProcessView from '../../src/views/ProcessView.vue'
import RunView from '../../src/views/RunView.vue'
import RunsView from '../../src/views/RunsView.vue'
import { registerExtension } from '../../src/extension'
import { parse } from '../../src/domain/rdf'
import { createAppRouter } from '../../src/router'
import { stampForming } from '../../src/stamp-forming'
import { mountView } from './mountView'

// The general UI alone, with a run of another process (injection moulding).
const EX = 'http://example.org/injection-moulding#'
const show = async (view: Component, query: Record<string, string> = {}) => {
  const text = await readFile(
    resolve(process.cwd(), 'tests/fixtures/injection-moulding.ttl'),
    'utf8',
  )
  return mountView(view, query, '/', parse(text))
}
beforeAll(() => registerExtension({}))
afterAll(() => registerExtension(stampForming))
beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('shows a run with its step window, setting and data', async () => {
  const { wrapper } = await show(RunView, { uri: EX + 'run' })
  expect(wrapper.get('h1').text()).toBe('Moulding run A')
  expect(wrapper.findAll('nav.tabs a').map((a) => a.text())).toEqual([
    'Process & steps',
    'Settings',
    'Data',
  ])
  const step = wrapper.get('[aria-live="polite"]').text()
  expect(step).toContain('Injecting')
  expect(step).toContain('2–5 s')
  expect(step).toContain('open nozzle')
  expect(step).toContain('Melt pressure recording')
})

it('states what is missing and fills nothing in', async () => {
  const { wrapper } = await show(RunView, { uri: EX + 'run', step: EX + 'cooling' })
  expect(wrapper.get('.fact-strip').text()).toContain('Not recorded')
  expect(wrapper.get('[aria-live="polite"]').text()).toContain('No times recorded for this step.')
})

it('lists all settings and all data of a run', async () => {
  const settings = await show(RunView, { uri: EX + 'run', tab: 'settings' })
  expect(settings.wrapper.text()).toContain('open nozzle')
  const data = await show(RunView, { uri: EX + 'run', tab: 'data' })
  expect(data.wrapper.findAll('a').filter((a) => a.text() === 'CSV')).toHaveLength(1)
})

it('shows a dataset without a series in its context', async () => {
  const { wrapper } = await show(DatasetView, { uri: EX + 'dataset' })
  const text = wrapper.text()
  expect(wrapper.get('.eyebrow').text()).toBe('Channel')
  expect(text).toContain('Melt pressure sensor')
  expect(text).toContain('Injecting 2–5 s')
  expect(text).toContain('open nozzle')
})

it('shows the measurement setup and the workflow', async () => {
  const setup = await show(EquipmentView)
  expect(setup.wrapper.text()).toContain('Injection moulding machine')
  const workflow = await show(ProcessView, { uri: EX + 'workflow' })
  expect(workflow.wrapper.text()).toContain('Cooling')
})

it('mentions no laminates or grippers on any page', async () => {
  for (const [view, query] of [
    [OverviewView, {}],
    [RunsView, {}],
    [DatasetsView, {}],
    [RunView, { uri: EX + 'run' }],
    [DatasetView, { uri: EX + 'dataset' }],
    [App, {}],
  ] as [Component, Record<string, string>][]) {
    const { wrapper } = await show(view, query)
    expect(wrapper.text()).not.toBe('')
    // Placeholders and links too.
    expect(wrapper.html()).not.toMatch(/laminate|gripper|film ply/i)
  }
  expect(
    createAppRouter()
      .getRoutes()
      .map((r) => r.path),
  ).not.toContain('/laminate')
})
