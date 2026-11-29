// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import DatasetView from '../../src/views/DatasetView.vue'
import { kraft3, topTemperature } from '../helpers'
import { mountView } from './mountView'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('explains Kraft 3: sensor, gripper, window and its gripper settings (CQ6, CQ7)', async () => {
  const { wrapper } = await mountView(DatasetView, { uri: kraft3 }, '/dataset')
  const text = wrapper.text()
  expect(wrapper.get('h1').text()).toBe('Gripper 3 force')
  expect(text).toContain('Gripper 3 force sensor')
  expect(text).toContain('Gripper force')
  expect(text).toContain('Gripping 7.52–168.26 s')
  expect(text).toContain('70F_1.1')
  const gripperRows = wrapper
    .findAll('tbody tr')
    .filter((r) => r.text().includes('Gripper positions'))
  expect(gripperRows).toHaveLength(1)
  expect(gripperRows[0]!.text()).toContain('110 mm')
  expect(wrapper.find('.timeline-highlight').exists()).toBe(true)
})

it('shows T O in context without its source files', async () => {
  const { wrapper } = await mountView(DatasetView, { uri: topTemperature }, '/dataset')
  expect(wrapper.text()).not.toContain('derived from')
  expect(wrapper.text()).not.toContain('Where it comes from')
  expect(wrapper.text()).not.toContain('_142533.txt')
  expect(wrapper.text()).toContain('Heating 17.16–87.48 s')
  expect(wrapper.text()).toContain('Laminate top surface temperature')
})

it('reports an unknown dataset', async () => {
  const { wrapper } = await mountView(
    DatasetView,
    { uri: 'http://purl.org/for/vpd#none' },
    '/dataset',
  )
  expect(wrapper.text()).toContain('Dataset not found.')
})
