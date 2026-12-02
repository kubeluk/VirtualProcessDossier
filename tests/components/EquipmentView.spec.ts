// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import EquipmentView from '../../src/views/EquipmentView.vue'
import { mountView } from './mountView'

const FOR = 'http://purl.org/for/'

afterEach(() => vi.restoreAllMocks())

describe('EquipmentView', () => {
  it('summarises each machine by observed property and keeps sensors collapsed', async () => {
    const { wrapper, update } = await mountView(EquipmentView, {}, '/equipment')
    const machines = wrapper.findAll('.machine')
    expect(machines.map((m) => m.find('h3').text())).toEqual(
      expect.arrayContaining([
        expect.stringContaining('IR oven'),
        expect.stringContaining('Press'),
        expect.stringContaining('Gripper frame'),
      ]),
    )
    // Machines are told apart by URI: the FoFa demonstrator has a press and a frame of its own.
    const machine = (uri: string) =>
      machines.find((m) => m.find('h3 a').attributes('title') === uri)!
    const press = machine(FOR + 'system/press/1#it')
    expect(press.text()).toContain('11 sensors')
    const groups = press.findAll('details.sensor-group')
    expect(groups.map((d) => d.find('summary').text())).toEqual([
      'Cavity pressure · 1 sensor',
      'Press force · 3 sensors',
      'Press position · 7 sensors',
    ])
    expect(groups.every((d) => !d.attributes('open'))).toBe(true)
    // The shared step is stated once for the machine, not per sensor.
    expect(press.findAll('.window')).toHaveLength(1)
    expect(press.find('.sensor-window').text()).toContain('Pressing')

    const frame = machine(FOR + 'system/frame/1#it')
    expect(frame.text()).toContain('24 sensors')
    expect(frame.findAll('details.sensor-group')).toHaveLength(3)
    expect(update).not.toHaveBeenCalled()
  })

  it('groups the sensors on a machine page', async () => {
    const { wrapper } = await mountView(
      EquipmentView,
      { uri: FOR + 'system/frame/1#it' },
      '/equipment',
    )
    const groups = wrapper.findAll('details.sensor-group')
    expect(groups.map((d) => d.find('summary').text())).toEqual([
      'Gripper angle · 8 sensors',
      'Gripper extension · 8 sensors',
      'Gripper force · 8 sensors',
    ])
    const first = groups[2]!.find('li').text()
    expect(first).toContain('Gripper 1 force sensor')
    // Channel headers are machine-export detail, not shown to process engineers.
    expect(first).not.toContain('Kraft 1 [N]')
  })

  it('hides the channel header on a sensor page', async () => {
    const { wrapper } = await mountView(
      EquipmentView,
      { uri: FOR + 'system/frame/1#kraft-1' },
      '/equipment',
    )
    expect(wrapper.find('h1').text()).toBe('Gripper 1 force sensor')
    expect(wrapper.find('.page-head').text()).not.toContain('Kraft 1 [N]')
    expect(wrapper.find('dl.facts').text()).not.toContain('Channel header')
  })
})
