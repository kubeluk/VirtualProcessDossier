// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import RunView from '../../src/views/RunView.vue'
import { NS } from '../../src/domain/rdf'
import { exampleRun } from '../helpers'
import { mountView } from './mountView'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('shows the run header, the timeline and the first timed step', async () => {
  const { wrapper, update } = await mountView(RunView, { uri: exampleRun }, '/run')
  const text = wrapper.text()
  expect(text).toContain('Trial 115')
  expect(text).toContain('Umformstudie Laminataufbau')
  expect(text).toContain('70F_1.1')
  const rows = wrapper.findAll('.timeline-row').map((r) => r.text())
  expect(rows.some((r) => r.includes('Heating') && r.includes('17.16–87.48 s'))).toBe(true)
  expect(rows.filter((r) => r.includes('No times recorded'))).toHaveLength(3)
  // Gripping is the first step with times (7.52 s), sharing its start with "Move to oven".
  expect(wrapper.get('[aria-live="polite"] h2').text()).toContain('Gripping')
  expect(update).not.toHaveBeenCalled()
})

it('selects a step: settings, window and the data of interest (CQ3, CQ8)', async () => {
  const { wrapper, router } = await mountView(
    RunView,
    { uri: exampleRun, step: NS.activity + 'pressing' },
    '/run',
  )
  const panel = wrapper.get('[aria-live="polite"]')
  expect(panel.text()).toContain('94.44–165.16 s')
  expect(panel.text()).toContain('Press force')
  expect(panel.text()).toContain('1000 kN')
  expect(panel.text()).not.toContain('aktuell!')
  expect(
    panel
      .findAll('tbody tr')
      .filter(
        (r) => r.text().includes('[bar]') || r.text().includes('[kN]') || r.text().includes('[mm]'),
      ).length,
  ).toBeGreaterThanOrEqual(11)
  const heating = wrapper.findAll('button.timeline-row').find((b) => b.text().includes('Heating'))!
  await heating.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.step).toBe(NS.activity + 'heating')
})

it('lists every dataset of the run, with and without sensor (CQ5)', async () => {
  const { wrapper } = await mountView(RunView, { uri: exampleRun, tab: 'data' }, '/run')
  const text = wrapper.text()
  expect(text).not.toContain('Protokoll Umformung')
  expect(text).not.toContain('Source export')
  expect(wrapper.findAll('a').some((a) => (a.attributes('href') ?? '').includes('-source'))).toBe(
    false,
  )
  expect(text).not.toContain('xlsx')
  expect(text).toContain('Channels without a sensor')
  expect(wrapper.findAll('a').filter((a) => a.text() === 'CSV')).toHaveLength(58)
})

it('shows no source provenance; an old provenance link opens the process tab', async () => {
  const { wrapper } = await mountView(RunView, { uri: exampleRun, tab: 'provenance' }, '/run')
  const text = wrapper.text()
  expect(wrapper.findAll('nav.tabs a').map((a) => a.text())).not.toContain('Provenance')
  expect(wrapper.find('.timeline-row').exists()).toBe(true)
  expect(text).not.toContain('aktuell!')
  expect(text).not.toContain('Journal row')
  // Operator measurements of the whole run stay visible without their journal cells.
  expect(text).toContain('11.224')
})

it('states missing step times and falls back to a step with settings', async () => {
  const { wrapper } = await mountView(
    RunView,
    { uri: 'http://purl.org/for/workflow/instance/demo-3_6#it' },
    '/run',
  )
  expect(wrapper.text()).toContain('No step times are recorded for this run yet')
  expect(wrapper.find('.timeline-bar').exists()).toBe(false)
  const panel = wrapper.get('[aria-live="polite"]')
  expect(panel.text()).toContain('No times recorded for this step.')
  expect(panel.findAll('tbody tr').length).toBeGreaterThan(0)
})

it('reports an unknown run', async () => {
  const { wrapper } = await mountView(
    RunView,
    { uri: 'http://purl.org/for/workflow/instance/none#it' },
    '/run',
  )
  expect(wrapper.text()).toContain('Run not found.')
})
