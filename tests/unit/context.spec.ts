import { describe, expect, it } from 'vitest'
import { label, objects, typed, value } from '../../src/domain/rdf'
import { BASE, NS } from '../../src/stamp-forming/namespaces'
import {
  datasetRun,
  datasetsOfStep,
  instanceFor,
  journalMeasurements,
  loggingStart,
  readDataset,
  relevantSlices,
  runData,
  runStudy,
  timeline,
  workflowTree,
} from '../../src/domain/model'
import { gripperPositions, settingsForChannel, settingsOf } from '../../src/stamp-forming/settings'
import { runLaminate } from '../../src/stamp-forming/laminate'
import { dataGraph, exampleLaminate, exampleRun, kraft3, topTemperature } from '../helpers'

// Expected answers: docs/competency-questions.md, run aplus-37.
const run = exampleRun
describe('run context of aplus-37', () => {
  it('CQ1: trial, date, study, campaign and laminate', async () => {
    const g = await dataGraph()
    expect(value(g, run, NS.dct + 'identifier')).toBe('115')
    expect(value(g, run, NS.dct + 'date')).toBe('2026-04-01T14:25:00+02:00')
    const { study, campaign } = runStudy(g, run)
    expect(label(g, study)).toBe('Forming study: laminate layup')
    expect(label(g, campaign)).toBe('KI-FOR campaign 2026-01')
    expect(runLaminate(g, run)).toBe(exampleLaminate)
    expect(value(g, exampleLaminate, NS.dct + 'identifier')).toBe('70F_1.1')
  })

  it('CQ1: spring runs belong to campaign 2026-01, September runs to 2026-02', async () => {
    const g = await dataGraph()
    // The journal runs of the ICT setup; the FoFa PLC runs have no study yet.
    const runs = typed(g, NS.wild + 'WorkflowInstance')
      .map((t) => t.value)
      .filter(
        (r) => value(g, r, NS.wild + 'workflowInstanceOf') === NS.workflow + 'stampFormingIct',
      )
    expect(runs).toHaveLength(11)
    const byCampaign = runs.map((r) => [
      value(g, r, NS.dct + 'date').slice(0, 7),
      label(g, runStudy(g, r).campaign),
    ])
    for (const [month, campaign] of byCampaign)
      expect(campaign).toBe(
        month === '2026-09' ? 'KI-FOR campaign 2026-02' : 'KI-FOR campaign 2026-01',
      )
    expect(byCampaign.filter(([, c]) => c === 'KI-FOR campaign 2026-02')).toHaveLength(4)
  })

  it('CQ2: workflow composition and step times relative to the start of logging', async () => {
    const g = await dataGraph()
    const model = value(g, run, NS.wild + 'workflowInstanceOf')
    expect(model).toBe(NS.workflow + 'stampFormingIct')
    const tree = workflowTree(g, model)!
    expect(tree.type).toBe('sequential')
    expect(tree.children.map((c) => c.uri.replace(NS.activity, ''))).toEqual([
      'load',
      'runIct',
      'unload',
      'photographLaminate',
    ])
    expect(tree.children[1]!.type).toBe('parallel')
    expect(new Date(loggingStart(g, run)).toISOString()).toBe('2026-04-01T12:22:31.180Z')
    const rows = Object.fromEntries(
      timeline(g, run, tree).rows.map((r) => [
        r.node.uri.replace(NS.activity, ''),
        [Math.round(r.from * 100) / 100, Math.round(r.to * 100) / 100],
      ]),
    )
    expect(rows).toMatchObject({
      gripping: [7.52, 168.26],
      moveToOven: [7.52, 17.16],
      heating: [17.16, 87.48],
      moveToPress: [87.48, 94.44],
      pressing: [94.44, 165.16],
    })
    for (const untimed of ['load', 'unload', 'photographLaminate'])
      expect(rows[untimed]!.every((v) => Number.isNaN(v))).toBe(true)
    expect(timeline(g, run, tree).span).toBeCloseTo(181.82, 2)
  })

  it('CQ3: settings per step and machine, with gripper positions', async () => {
    const g = await dataGraph()
    const of = (step: string) =>
      Object.fromEntries(
        settingsOf(g, instanceFor(g, run, NS.activity + step))
          .filter((s) => !s.gripper)
          .map((s) => [s.parameter.replace(NS.param, ''), s.value + (s.unit ? ' ' + s.unit : '')]),
      )
    expect(of('heating')).toEqual({
      targetLaminateTemperatureTop: '280 °C',
      targetLaminateTemperatureBottom: '280 °C',
      holdingTime: '10 s',
      heatingZonePowerTopMiddle: '80 %',
      heatingZonePowerTopEdge: '20 %',
      heatingZonePowerTopCorner: '20 %',
      heatingZonePowerBottomMiddle: '100 %',
      heatingZonePowerBottomEdge: '20 %',
      heatingZonePowerBottomCorner: '20 %',
    })
    expect(of('pressing')).toMatchObject({
      pressForce: '1000 kN',
      coolingTime: '60 s',
      closingSpeedProfile: '60-80, 25-60, 10-35, 5-15, 0-10',
      moldTemperatureTop: '110 °C',
      toolConfiguration: 'Drapiernapf',
    })
    const profile = settingsOf(g, instanceFor(g, run, NS.activity + 'pressing')).find(
      (s) => s.profile.length,
    )!.profile
    expect(profile.map((p) => [p.position, p.speed])).toEqual([
      ['60', '80'],
      ['25', '60'],
      ['10', '35'],
      ['5', '15'],
      ['0', '10'],
    ])
    expect(profile[0]!.speedUnit).toBe('mm/s')
    expect(of('gripping')).toEqual({
      gripperTensionHeating: '100',
      gripperTensionForming: '300',
      gripperReworkForce: '0',
    })
    const positions = gripperPositions(settingsOf(g, instanceFor(g, run, NS.activity + 'gripping')))
    expect(positions.map((p) => [p.number, p.side, p.offset])).toEqual([
      [1, 'right', 110],
      [2, 'right', -110],
      [3, 'left', 110],
      [4, 'left', -110],
      [5, 'top', 110],
      [6, 'top', -110],
      [7, 'bottom', 110],
      [8, 'bottom', -110],
    ])
    expect(value(g, NS.activity + 'heating', NS.ssn + 'implementedBy')).toBe(
      BASE + 'system/oven/1#it',
    )
  })
})

describe('data in context of aplus-37', () => {
  it('CQ5: journal, source export and 58 channels, 45 of them with a sensor', async () => {
    const g = await dataGraph()
    const data = runData(g, run)
    expect(data.journals).toEqual([NS.dossier + 'journal-2026-01'])
    expect(data.series).toEqual([NS.dossier + 'aplus-37-source'])
    expect(data.channels).toHaveLength(58)
    const without = data.channels.filter((c) => !c.sensor).map((c) => c.name)
    expect(without).toHaveLength(13)
    expect(without).toEqual(
      expect.arrayContaining([
        'Pos Ext 1',
        'WVP',
        'T 1',
        'Laminate top surface target temperature',
      ]),
    )
    expect(data.channels.every((c) => c.downloads.length === 1)).toBe(true)
  })

  it('CQ6: what T O and Kraft 3 observe', async () => {
    const g = await dataGraph()
    const to = readDataset(g, topTemperature)
    expect([label(g, to.host), label(g, to.property), to.unit]).toEqual([
      'IR oven',
      'Laminate top surface temperature',
      '°C',
    ])
    expect(to.feature).toBe(exampleLaminate)
    const kraft = readDataset(g, kraft3)
    expect([
      label(g, kraft.host),
      label(g, kraft.property),
      kraft.unit,
      label(g, kraft.feature),
    ]).toEqual(['Gripper 3', 'Gripper force', 'N', 'Gripper 3'])
  })

  it('CQ7: run, step window and settings of Kraft 3, limited to its gripper', async () => {
    const g = await dataGraph()
    const kraft = readDataset(g, kraft3)
    expect(datasetRun(g, kraft3)).toBe(run)
    const [context] = settingsForChannel(g, run, kraft)
    expect(context!.slice.label).toBe('Gripping')
    expect([context!.slice.from, context!.slice.to].map((v) => Math.round(v * 100) / 100)).toEqual([
      7.52, 168.26,
    ])
    const positions = context!.settings.filter((s) => s.gripper)
    expect(positions.map((p) => [p.gripper, p.value])).toEqual([
      [BASE + 'system/frame/1#gripper-3', '110'],
    ])
    expect(
      context!.settings
        .filter((s) => !s.gripper)
        .map((s) => s.value)
        .sort(),
    ).toEqual(['0', '100', '300'])
  })

  it('CQ8: datasets of the pressing step, cut to its window', async () => {
    const g = await dataGraph()
    const channels = datasetsOfStep(g, run, NS.activity + 'pressing')
    expect(channels.map((c) => c.name).sort()).toEqual(
      [
        'Cavity pressure',
        'Press force AZ',
        'Press force PLL',
        'Press net force',
        'Press position SEZ',
        'Press position SP 1',
        'Press position SP 2',
        'Press position SP 3',
        'Press position SP 4',
        'Press position WSEZ',
        'Press position WSP',
      ].sort(),
    )
    const slices = channels.flatMap((c) => relevantSlices(g, run, c))
    expect(new Set(slices.map((s) => `${s.from.toFixed(2)}–${s.to.toFixed(2)}`))).toEqual(
      new Set(['94.44–165.16']),
    )
  })

  it('journal measurements stay apart from channel data', async () => {
    const g = await dataGraph()
    expect(
      journalMeasurements(g, run).map((m) => [m.property.replace(NS.property, ''), m.value]),
    ).toEqual([
      ['heatingTime', '68.944'],
      ['transferAndPressingTime', '11.224'],
      ['transferTime', '7.416'],
    ])
  })
})

// Provenance stays in the knowledge graph (CQ10 query); the UI does not show it.
describe('provenance in the knowledge graph (CQ10)', () => {
  it('keeps journal cells and source files for settings, laminate, run and channels', async () => {
    const g = await dataGraph()
    const derived = (entity: string) =>
      objects(g, entity, NS.prov + 'wasDerivedFrom').map((t) => t.value)
    const pressForce = BASE + 'workflow/instance/aplus-37#setting-pressForce'
    expect(value(g, pressForce, NS.dct + 'source')).toBe('aktuell!AD87')
    expect(derived(pressForce)).toEqual([NS.dossier + 'journal-2026-01'])
    expect(derived(run)).toContain(NS.dossier + 'journal-2026-01')
    expect(objects(g, exampleLaminate, NS.dct + 'source').map((t) => t.value)).toEqual([
      'aktuell!G87',
      'aktuell!I87',
    ])
    expect(derived(topTemperature)).toEqual([NS.dossier + 'aplus-37-source'])
  })
})
