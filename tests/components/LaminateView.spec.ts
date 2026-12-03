// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import LaminateView from '../../src/stamp-forming/views/LaminateView.vue'
import { repository } from '../../src/services/repository'
import { exampleLaminate } from '../helpers'
import { mountView } from './mountView'

vi.mock('../../src/stamp-forming/laminateQr', async (original) => ({
  ...(await original<typeof import('../../src/stamp-forming/laminateQr')>()),
  generateLaminateQr: vi.fn(),
}))
beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('shows the laminate, its plies and needle points, and offers a QR code (CQ4)', async () => {
  const { wrapper, update } = await mountView(LaminateView, { uri: exampleLaminate }, '/laminate')
  expect(wrapper.text()).toContain('70F_1.1')
  expect(wrapper.text()).toContain('A+ PA6-GF70 & Folie')
  expect(wrapper.findAll('.ply')).toHaveLength(10)
  expect(wrapper.findAll('.ply-bar.film')).toHaveLength(2)
  expect(wrapper.findAll('circle.needle')).toHaveLength(8)
  expect(wrapper.text()).toContain('Generate QR code')
  expect(repository.listRuns).toHaveBeenCalledWith({ laminate: exampleLaminate }, 50)
  expect(update).not.toHaveBeenCalled()
})

it.each(['http://purl.org/for/laminate/unknown-test-id#it', ''])(
  'reports a missing laminate without a QR action: %s',
  async (uri) => {
    const { wrapper } = await mountView(LaminateView, uri ? { uri } : {}, '/laminate')
    expect(wrapper.text()).toContain('Laminate not found.')
    expect(wrapper.text()).not.toContain('Generate QR code')
  },
)
