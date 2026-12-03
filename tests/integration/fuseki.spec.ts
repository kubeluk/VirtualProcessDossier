import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Store, merge, value } from '../../src/domain/rdf'
import { BASE, NS } from '../../src/stamp-forming/namespaces'
import { KnowledgeRepository } from '../../src/services/repository'
import { buildSeedGraph, seed } from '../../scripts/seed'
import { datasetRun, readDataset, runData, timeline, workflowTree } from '../../src/domain/model'
import { settingsForChannel } from '../../src/stamp-forming/settings'
import { readLaminate, runLaminate } from '../../src/stamp-forming/laminate'
import { LaminateRepository } from '../../src/stamp-forming/queries'
import {
  DATA,
  bottomTemperature,
  canonical,
  exampleLaminate,
  exampleRun,
  kraft3,
  topTemperature,
} from '../helpers'

const url = process.env.FUSEKI_URL ?? 'http://localhost:3330'
const dataset = 'vpd_it_' + Date.now()
const headers = {
  Authorization:
    'Basic ' + Buffer.from('admin:' + (process.env.ADMIN_PASSWORD ?? 'admin')).toString('base64'),
}
const authorizedFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    headers: { ...Object.fromEntries(new Headers(init?.headers)), ...headers },
  })
const repo = new KnowledgeRepository(
  url + '/' + dataset + '/sparql',
  url + '/' + dataset + '/update',
  authorizedFetch,
)
const all = () => repo.construct('CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }')
let refs: Store
beforeAll(async () => {
  await seed({ url, dataset, password: process.env.ADMIN_PASSWORD })
  refs = await repo.getReferenceGraph()
})
afterAll(async () => {
  await fetch(url + '/$/datasets/' + dataset, { method: 'DELETE', headers })
})

describe('seeding a real Fuseki', () => {
  it('loads exactly the data/ files and preserves them on repeated startup', async () => {
    const before = await canonical(await all())
    expect(before).toBe(await canonical(await buildSeedGraph(DATA)))
    expect(await seed({ url, dataset })).toMatchObject({ seeded: false })
    expect(await canonical(await all())).toBe(before)
  })
})

describe('competency questions against Fuseki', () => {
  it('CQ1: lists runs with study, campaign and laminate', async () => {
    const runs = await repo.listRuns({}, 100)
    expect(runs.total).toBe(12)
    const example = runs.items.find((r) => r.uri === exampleRun)!
    expect(example).toMatchObject({
      trial: '115',
      study: BASE + 'study/umformstudie-laminataufbau#it',
      campaign: BASE + 'campaign/ki-for-2026-01#it',
      extra: { laminate: exampleLaminate, panel: '70F_1.1', material: 'A+ PA6-GF70 & Folie' },
      datasetCount: 58,
    })
    const study = await repo.listRuns({ study: example.study })
    expect(study.items.map((r) => r.uri)).toEqual([exampleRun])
    expect((await repo.listRuns({ laminate: exampleLaminate })).total).toBe(1)
    expect((await repo.listRuns({ source: NS.dossier + 'journal-2026-01' })).total).toBe(1)
  })

  it('CQ2–CQ4: the run context holds steps, settings and the laminate', async () => {
    const g = merge(refs, await repo.getRunContext(exampleRun))
    const tree = workflowTree(g, value(g, exampleRun, NS.wild + 'workflowInstanceOf'))!
    const pressing = timeline(g, exampleRun, tree).rows.find(
      (r) => r.node.uri === NS.activity + 'pressing',
    )!
    expect([pressing.from, pressing.to].map((v) => Math.round(v * 100) / 100)).toEqual([
      94.44, 165.16,
    ])
    expect(runLaminate(g, exampleRun)).toBe(exampleLaminate)
    const laminate = readLaminate(g, exampleLaminate)
    expect(laminate.plies).toHaveLength(10)
    expect(laminate.needles).toHaveLength(8)
    expect(runData(g, exampleRun).channels).toHaveLength(58)
  })

  it('CQ5, CQ9: filters datasets by run and by recording context', async () => {
    expect((await repo.listDatasets({ run: exampleRun })).total).toBe(60)
    const cq9 = await repo.listDatasets({
      parameter: NS.param + 'targetLaminateTemperatureTop',
      value: '280',
      film: '1',
      quantityKind: 'http://qudt.org/vocab/quantitykind/Temperature',
    })
    expect(cq9.items.map((d) => d.uri).sort()).toEqual([topTemperature, bottomTemperature])
    expect(
      (await repo.listDatasets({ step: NS.activity + 'pressing', run: exampleRun })).total,
    ).toBe(11)
    expect(
      (await repo.listDatasets({ host: BASE + 'system/frame/1#it', run: exampleRun })).total,
    ).toBe(24)
    expect(
      (
        await repo.listDatasets({
          parameter: NS.param + 'pressForce',
          operator: '>=',
          value: '2000',
        })
      ).total,
    ).toBe(0)
  })

  it('CQ6, CQ7, CQ10: one response carries a dataset with its run context', async () => {
    const g = merge(refs, await repo.getDatasetContext(kraft3))
    const channel = readDataset(g, kraft3)
    expect(channel.host).toBe(BASE + 'system/frame/1#gripper-3')
    const run = datasetRun(g, kraft3)
    expect(run).toBe(exampleRun)
    const [context] = settingsForChannel(g, run, channel)
    expect(Math.round(context!.slice.from * 100) / 100).toBe(7.52)
    expect(context!.settings.filter((s) => s.gripper).map((s) => s.value)).toEqual(['110'])
    // This dataset has one distribution: blank nodes are not duplicated across responses.
    expect(g.getQuads(kraft3, NS.dcat + 'distribution', null, null)).toHaveLength(1)
  })

  it('lists laminates with their runs', async () => {
    const laminates = await new LaminateRepository(repo).listLaminates()
    expect(laminates.total).toBe(11)
    expect(laminates.items.find((l) => l.uri === exampleLaminate)).toMatchObject({
      identifier: '70F_1.1',
      plies: 10,
      film: true,
      runs: [exampleRun],
    })
  })
})
