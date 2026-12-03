import { describe, expect, it } from 'vitest'
import { label, unit, value } from '../../src/domain/rdf'
import { BASE, NS } from '../../src/stamp-forming/namespaces'
import {
  describeState,
  instanceFor,
  readStep,
  runData,
  runStudy,
  setupOf,
  timeline,
  workflowTree,
} from '../../src/domain/model'
import { settingsOf } from '../../src/stamp-forming/settings'
import { runLaminate } from '../../src/stamp-forming/laminate'
import { stepColor } from '../../src/utils/steps'
import { dataGraph } from '../helpers'

// A run of the FoFa in-frame demonstrator, from a PLC upload instead of a journal.
const run = BASE + 'workflow/instance/run_20261127T093659_ab7260441ace46cf#it'

describe('FoFa PLC run', () => {
  it('follows the FoFa workflow; steps the PLC did not record stay untimed', async () => {
    const g = await dataGraph()
    const model = value(g, run, NS.wild + 'workflowInstanceOf')
    expect(model).toBe(NS.workflow + 'stampForming')
    const rows = Object.fromEntries(
      timeline(g, run, workflowTree(g, model)!).rows.map((r) => [
        r.node.uri.replace(NS.activity, ''),
        [Math.round(r.from * 10) / 10, Math.round(r.to * 10) / 10],
      ]),
    )
    expect(rows).toMatchObject({ moveToPressFofa: [0, 10.1], pressingFofa: [10.1, 84.8] })
    for (const untimed of ['loadFofa', 'moveToOvenFofa', 'heatingFofa']) {
      expect(rows[untimed]!.every((v) => Number.isNaN(v))).toBe(true)
      const step = readStep(g, instanceFor(g, run, NS.activity + untimed)!)
      expect(describeState(step.state)).toBe('Not recorded')
    }
  })

  it('files the run under its study and keeps the missing laminate explicit', async () => {
    const g = await dataGraph()
    expect(runStudy(g, run)).toEqual({
      study: BASE + 'study/demo-test-run#it',
      campaign: BASE + 'campaign/ki-for-demonstrator-runs#it',
    })
    expect(runLaminate(g, run)).toBe('')
  })

  it('reads the PLC settings with readable units', async () => {
    const g = await dataGraph()
    const heating = settingsOf(g, instanceFor(g, run, NS.activity + 'heatingFofa'))
    expect(heating.map((s) => [s.label, s.value, s.unit])).toEqual([
      ['Oven temperature setpoint', '280', '°C'],
      ['Temperature stable time', '1', 's'],
      ['Temperature tolerance', '20', 'K'],
    ])
    const gripping = settingsOf(g, instanceFor(g, run, NS.activity + 'grippingFofa'))
    expect(gripping.filter((s) => s.gripper).map((s) => label(g, s.gripper))).toEqual(
      Array.from({ length: 8 }, (_, i) => 'Gripper ' + (i + 1)),
    )
  })

  it('separates sensor channels from the other logged datasets', async () => {
    const g = await dataGraph()
    const { channels } = runData(g, run)
    expect(channels).toHaveLength(136)
    expect(channels.filter((c) => c.sensor)).toHaveLength(32)
  })
})

describe('machines and sensors shared by name with the ICT setup', () => {
  it('are told apart by the setup their URI belongs to', async () => {
    const g = await dataGraph()
    expect(setupOf(g, BASE + 'system/press/1#it')).toBe(BASE + 'system/ict#it')
    expect(setupOf(g, BASE + 'system/press/2#it')).toBe(BASE + 'system/demonstrator#it')
    expect(setupOf(g, BASE + 'system/frame/1#kraft-1')).toBe(BASE + 'system/ict#it')
    expect(setupOf(g, BASE + 'system/frame/2#force-1')).toBe(BASE + 'system/demonstrator#it')
    expect(label(g, BASE + 'system/press/1#it')).toBe(label(g, BASE + 'system/press/2#it'))
  })
})

describe('labels shared with the FoFa setup', () => {
  it('gives a step of another setup the colour of its base step', () => {
    expect(stepColor(NS.activity + 'heatingFofa')).toBe(stepColor(NS.activity + 'heating'))
    expect(stepColor(NS.activity + 'unloadFofa')).toBe(stepColor(NS.activity + 'unload'))
    expect(stepColor(NS.activity + 'moveToPressFofa')).toBe('var(--step-idle)')
  })
  it('writes kelvin as K', () => expect(unit(NS.unit + 'K')).toBe('K'))
})
