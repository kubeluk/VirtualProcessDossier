import { beforeAll, describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { validateGraph } from '../../src/domain/validation'
import { Store, df, merge, n, parse, type Quad } from '../../src/domain/rdf'
import { NS, BASE } from '../../src/stamp-forming/namespaces'
import { readDataset } from '../../src/domain/model'
import { DATA, dataGraph } from '../helpers'

const run = BASE + 'workflow/instance/aplus-37#'
const recording = NS.observation + 'aplus-37-01-p-kav-obs'
const sensor = BASE + 'system/press/1#p-kav'

/** [rule, subject, predicate, replacement or undefined to remove the link, reported focus node] */
const broken: [string, string, string, string | undefined, string][] = [
  ['a run without a workflow', run + 'it', NS.wild + 'workflowInstanceOf', undefined, run + 'it'],
  [
    'a step without a run',
    run + 'heating',
    NS.wild + 'inWorkflowInstance',
    undefined,
    run + 'heating',
  ],
  [
    'a setting without a parameter',
    run + 'setting-pressForce',
    NS.vpd + 'parameter',
    undefined,
    run + 'setting-pressForce',
  ],
  [
    'a setting without a source',
    run + 'setting-pressForce',
    NS.prov + 'wasDerivedFrom',
    undefined,
    run + 'setting-pressForce',
  ],
  ['a sensor without a host', sensor, NS.sosa + 'isHostedBy', undefined, sensor],
  ['a recording without a run', recording, NS.dct + 'isPartOf', undefined, recording],
  ['a recording without a dataset', recording, NS.sosa + 'hasResult', undefined, recording],
  [
    'a step that uses something other than a setting or laminate',
    run + 'load',
    NS.prov + 'used',
    sensor,
    run + 'load',
  ],
  [
    'a sensor relevant during something that is no step',
    sensor,
    NS.vpd + 'hasRelevanceDuringActivity',
    sensor,
    sensor,
  ],
  [
    'a recording about something of the wrong class',
    recording,
    NS.sosa + 'hasFeatureOfInterest',
    BASE + 'property#pressPosition',
    recording,
  ],
  [
    'a dataset that does not name its recording',
    NS.dossier + 'aplus-37-01-p-kav-ds',
    NS.prov + 'wasGeneratedBy',
    undefined,
    recording,
  ],
]

/** Each link is valid on its own, but they do not fit together: [rule, subject, predicate, replacement, message] */
const mismatched: [string, string, string, Quad['object'], string][] = [
  [
    'an observed property that is not the one of the sensor',
    recording,
    NS.sosa + 'observedProperty',
    n(BASE + 'property#pressPosition'),
    'The observed property is not the one its sensor observes.',
  ],
  [
    'a start after the end',
    run + 'heating',
    NS.prov + 'endedAtTime',
    df.literal('2020-01-01T00:00:00Z', n(NS.xsd + 'dateTime')),
    'The start is after the end.',
  ],
  [
    'a step of another workflow',
    run + 'heating',
    NS.wild + 'activityInstanceOf',
    n(BASE + 'activity#heatingFofa'),
    'The activity is not part of the workflow of the run.',
  ],
  [
    'a setting whose parameter is no input of its step',
    run + 'setting-pressForce',
    NS.vpd + 'parameter',
    n(BASE + 'param#holdingTime'),
    'The parameter is not an input of the step that used the setting.',
  ],
]

const readShapes = async (file: string) => parse(await readFile(join(DATA, file), 'utf8'))

describe('context shapes', () => {
  let graph: Store
  let vpdAp: Store
  let shapes: Store
  beforeAll(async () => {
    graph = await dataGraph()
    vpdAp = await readShapes('vpd-ap/vpd-ap-shapes.ttl')
    shapes = merge(vpdAp, await readShapes('stamp-forming/stamp-forming-shapes.ttl'))
  })

  it('keep stamp forming out of VPD-AP', () => {
    const own = vpdAp
      .getQuads(null, null, null, null)
      .flatMap((q) => [q.subject, q.predicate, q.object])
      .filter((t) => t.termType === 'NamedNode' && t.value.startsWith(BASE))
    expect(own.map((t) => t.value)).toEqual([])
  })

  it('explain every rule with one message', () => {
    const inner = [NS.sh + 'not', NS.sh + 'or', NS.sh + 'xone'].map(n)
    // The rules for values and for the structure of the laminate have no messages of their own.
    const context = [
      'StepUsesSettingOrLaminate',
      'OneLaminatePerRun',
      'DatasetInSeriesOfRun',
      'DatasetOrValueNotedByHand',
      'QuantityValue',
    ].map((name) => n(BASE + 'shape#' + name))
    for (const shape of context)
      expect(
        shapes.countQuads(shape, n(NS.rdf + 'type'), n(NS.sh + 'NodeShape'), null),
        shape.value,
      ).toBe(1)
    const general = vpdAp.getSubjects(n(NS.rdf + 'type'), n(NS.sh + 'NodeShape'), null)
    for (const shape of [...general, ...context]) {
      const rules: Quad['object'][] = shapes.getObjects(shape, n(NS.sh + 'property'), null)
      if (inner.some((p) => shapes.countQuads(shape, p, null, null) > 0)) rules.push(shape)
      for (const rule of rules)
        expect(shapes.countQuads(rule, n(NS.sh + 'message'), null, null), shape.value).toBe(1)
    }
  })

  it('check the values of every parameter with exactly one rule', () => {
    const parameters = graph.getSubjects(n(NS.rdf + 'type'), n(NS.ssn + 'Input'), null)
    expect(parameters.length).toBeGreaterThan(0)
    for (const parameter of parameters)
      expect(
        graph.countQuads(null, n(NS.sh + 'targetNode'), parameter, null),
        parameter.value,
      ).toBe(1)
    for (const parameter of graph.getObjects(null, n(NS.sh + 'targetNode'), null))
      expect(
        graph.countQuads(parameter, n(NS.rdf + 'type'), n(NS.ssn + 'Input'), null),
        parameter.value,
      ).toBe(1)
  })

  it('accept the demo data with VPD-AP alone', async () => {
    expect((await validateGraph(graph, vpdAp)).messages).toEqual([])
  })

  it('accept the demo data', async () => {
    expect((await validateGraph(graph, shapes)).messages).toEqual([])
  })

  it('have something to check in the demo data', () => {
    const classes = shapes.getObjects(null, n(NS.sh + 'targetClass'), null)
    const predicates = shapes.getObjects(null, n(NS.sh + 'targetSubjectsOf'), null)
    expect(classes.length).toBeGreaterThan(0)
    expect(predicates.length).toBeGreaterThan(0)
    for (const c of classes)
      expect(graph.countQuads(null, n(NS.rdf + 'type'), c, null), c.value).toBeGreaterThan(0)
    for (const p of predicates)
      expect(graph.countQuads(null, p, null, null), p.value).toBeGreaterThan(0)
  })

  it.each(broken)('reject %s', async (_, subject, predicate, replacement, focus) => {
    const changed = merge(graph)
    const old = changed.getQuads(n(subject), n(predicate), null, null)
    expect(old.length).toBeGreaterThan(0)
    changed.removeQuads(old)
    if (replacement) changed.addQuad(df.quad(n(subject), n(predicate), n(replacement)))
    const report = await validateGraph(changed, shapes)
    expect(report.conforms).toBe(false)
    expect(report.messages.some((m) => m.startsWith(focus + ' · '))).toBe(true)
  })

  it('reject a used laminate without its class only as stamp forming', async () => {
    const changed = merge(graph)
    const laminate = n(BASE + 'laminate/aplus-37#it')
    const old = changed.getQuads(laminate, n(NS.rdf + 'type'), n(NS.for + 'Laminate'), null)
    expect(old.length).toBe(1)
    changed.removeQuads(old)
    expect((await validateGraph(changed, vpdAp)).conforms).toBe(true)
    const report = await validateGraph(changed, shapes)
    expect(report.messages.some((m) => m.endsWith('neither a setting nor a laminate.'))).toBe(true)
  })

  it.each([NS.sosa + 'hasResult', NS.sosa + 'observedProperty', NS.sosa + 'hasFeatureOfInterest'])(
    'reject a value noted by hand without %s only as stamp forming',
    async (predicate) => {
      const changed = merge(graph)
      const note = run + 'journal-heatingTime'
      const old = changed.getQuads(n(note), n(predicate), null, null)
      expect(old.length).toBe(1)
      changed.removeQuads(old)
      expect((await validateGraph(changed, vpdAp)).conforms).toBe(true)
      const report = await validateGraph(changed, shapes)
      expect(
        report.messages.some((m) => m.startsWith(note + ' · ') && m.endsWith('noted by hand.')),
      ).toBe(true)
    },
  )

  it.each([
    [NS.dct + 'isPartOf', 'A sensor observation must belong to exactly one run'],
    [NS.sosa + 'hasResult', 'A sensor observation must have exactly one dataset as its result'],
    [NS.sosa + 'hasFeatureOfInterest', 'A sensor observation must be about exactly one thing'],
    [NS.sosa + 'observedProperty', 'A sensor observation must observe exactly one property'],
  ])('say what is wrong with a recording without %s', async (predicate, message) => {
    const changed = merge(graph)
    changed.removeQuads(changed.getQuads(n(recording), n(predicate), null, null))
    const report = await validateGraph(changed, shapes)
    expect(
      report.messages.some((m) => m.startsWith(recording + ' · ') && m.includes(message)),
    ).toBe(true)
  })

  it('reject a recording without sensor that its dataset does not name', async () => {
    const changed = merge(graph)
    const dataset = n(NS.dossier + 'aplus-37-01-p-kav-ds')
    changed.removeQuads(changed.getQuads(n(recording), n(NS.sosa + 'madeBySensor'), null, null))
    changed.removeQuads(changed.getQuads(dataset, n(NS.prov + 'wasGeneratedBy'), null, null))
    const report = await validateGraph(changed, shapes)
    expect(report.messages.some((m) => m.startsWith(recording + ' · '))).toBe(true)
  })

  it('accept a dataset with several distributions and show all of them', async () => {
    const changed = merge(graph)
    const dataset = n(NS.dossier + 'aplus-37-01-p-kav-ds')
    const before = readDataset(changed, dataset)
    const other = n(NS.dossier + 'test-distribution')
    changed.addQuad(df.quad(dataset, n(NS.dcat + 'distribution'), other))
    changed.addQuad(df.quad(other, n(NS.rdf + 'type'), n(NS.dcat + 'Distribution')))
    changed.addQuad(df.quad(other, n(NS.dcat + 'mediaType'), df.literal('application/x-test')))
    changed.addQuad(df.quad(other, n(NS.dcat + 'downloadURL'), n('http://example.com/test')))
    expect((await validateGraph(changed, shapes)).messages).toEqual([])
    const after = readDataset(changed, dataset)
    expect(after.downloads).toEqual([...before.downloads, 'http://example.com/test'])
    expect(after.media.split(', ')).toEqual(['application/x-test', before.media].sort())
  })

  it('reject a run with two laminates', async () => {
    const changed = merge(graph)
    const other = graph
      .getSubjects(n(NS.rdf + 'type'), n(NS.for + 'Laminate'), null)
      .find((l) => l.value !== BASE + 'laminate/aplus-37#it')!
    changed.addQuad(df.quad(n(run + 'load'), n(NS.prov + 'used'), other))
    const report = await validateGraph(changed, shapes)
    expect(report.messages.some((m) => m.endsWith('The run uses more than one laminate.'))).toBe(
      true,
    )
  })

  it.each([
    ['missing', undefined],
    ['of another run', NS.dossier + 'demo-7.6-source'],
  ])('reject a dataset whose series is %s', async (_, series) => {
    const changed = merge(graph)
    const dataset = n(NS.dossier + 'aplus-37-01-p-kav-ds')
    const old = changed.getQuads(dataset, n(NS.dcat + 'inSeries'), null, null)
    expect(old.length).toBe(1)
    changed.removeQuads(old)
    if (series) {
      expect(graph.countQuads(n(series), n(NS.dct + 'isPartOf'), null, null)).toBe(1)
      changed.addQuad(df.quad(dataset, n(NS.dcat + 'inSeries'), n(series)))
    }
    const report = await validateGraph(changed, shapes)
    expect(
      report.messages.some(
        (m) => m.startsWith(recording + ' · ') && m.endsWith('not in a series of the run.'),
      ),
    ).toBe(true)
  })

  it.each(mismatched)('reject %s', async (_, subject, predicate, replacement, message) => {
    const changed = merge(graph)
    const old = changed.getQuads(n(subject), n(predicate), null, null)
    expect(old.length).toBe(1)
    changed.removeQuads(old)
    changed.addQuad(df.quad(n(subject), n(predicate), replacement))
    const report = await validateGraph(changed, shapes)
    expect(report.messages.some((m) => m.startsWith(subject + ' · ') && m.endsWith(message))).toBe(
      true,
    )
  })
})
