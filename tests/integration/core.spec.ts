import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { registerExtension } from '../../src/extension'
import { merge } from '../../src/domain/rdf'
import { readDataset, settingsForChannel } from '../../src/domain/model'
import { KnowledgeRepository } from '../../src/services/repository'
import { stampForming } from '../../src/stamp-forming'

// The general queries alone, with a run of another process (injection moulding).
const EX = 'http://example.org/injection-moulding#'
const url = process.env.FUSEKI_URL ?? 'http://localhost:3330'
const dataset = 'vpd_core_' + Date.now()
const headers = {
  Authorization:
    'Basic ' + Buffer.from('admin:' + (process.env.ADMIN_PASSWORD ?? 'admin')).toString('base64'),
}
const repo = new KnowledgeRepository(
  url + '/' + dataset + '/sparql',
  url + '/' + dataset + '/update',
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...Object.fromEntries(new Headers(init?.headers)), ...headers },
    }),
)
beforeAll(async () => {
  registerExtension({})
  const created = await fetch(url + '/$/datasets', {
    method: 'POST',
    headers,
    body: new URLSearchParams({ dbName: dataset, dbType: 'mem' }),
  })
  expect(created.ok).toBe(true)
  const loaded = await fetch(url + '/' + dataset + '/data?default', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'text/turtle' },
    body: await readFile(resolve(process.cwd(), 'tests/fixtures/injection-moulding.ttl'), 'utf8'),
  })
  expect(loaded.ok).toBe(true)
})
afterAll(async () => {
  registerExtension(stampForming)
  await fetch(url + '/$/datasets/' + dataset, { method: 'DELETE', headers })
})

describe('general queries without a use case', () => {
  it('list the run and count its data', async () => {
    const runs = await repo.listRuns({ search: 'moulding' })
    expect(runs.items).toMatchObject([{ uri: EX + 'run', trial: '', datasetCount: 1, extra: {} }])
    expect(await repo.stats()).toEqual({ runs: 1, datasets: 1, sensors: 1 })
  })
  it('list the dataset as a channel although it has no series', async () => {
    const channels = await repo.listDatasets({ kind: 'channel' })
    expect(channels.items).toMatchObject([
      { uri: EX + 'dataset', kind: 'channel', run: EX + 'run' },
    ])
    expect((await repo.listDatasets({ kind: 'dataset' })).total).toBe(0)
    expect((await repo.datasetFacets()).media).toEqual(['text/csv'])
  })
  it('find the dataset by a setting of its step', async () => {
    const find = (value: string) =>
      repo.listDatasets({ kind: 'channel', parameter: EX + 'nozzle', value })
    expect((await find('open nozzle')).total).toBe(1)
    expect((await find('closed nozzle')).total).toBe(0)
  })
  it('return the dataset with its run context', async () => {
    const g = merge(await repo.getReferenceGraph(), await repo.getDatasetContext(EX + 'dataset'))
    const [context] = settingsForChannel(g, EX + 'run', readDataset(g, EX + 'dataset'))
    expect([context!.slice.from, context!.slice.to]).toEqual([2, 5])
    expect(context!.settings.map((s) => s.value)).toEqual(['open nozzle'])
  })
})
