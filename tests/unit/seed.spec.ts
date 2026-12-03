import { describe, expect, it, vi } from 'vitest'
import { Store, df, n, merge } from '../../src/domain/rdf'
import { NS, BASE } from '../../src/stamp-forming/namespaces'
import { buildSeedGraph, seed, seedFiles, validateSeedGraph } from '../../scripts/seed'
import { DATA, dataGraph, exampleLaminate, exampleRun } from '../helpers'

describe('seed data', () => {
  it('loads every Turtle file below data/, including all demo runs', async () => {
    const files = await seedFiles(DATA)
    expect(files).toEqual(
      expect.arrayContaining([
        'stamp-forming/stamp-forming-shapes.ttl',
        'stamp-forming/ict/systems.ttl',
        'stamp-forming/ict/workflow-ict.ttl',
        'demo-runs/run_20260401_142533/vpd.ttl',
        'demo-runs/journal-demo.ttl',
      ]),
    )
    expect(files.every((f) => f.endsWith('.ttl'))).toBe(true)
  })

  it('satisfies the shapes and the run invariants', async () => {
    await expect(validateSeedGraph(await dataGraph())).resolves.toBeUndefined()
  })

  it('uses qudt:value and qudt:hasUnit only, also as shape paths', async () => {
    const graph = await dataGraph()
    for (const name of ['numericValue', 'unit']) {
      const term = n(NS.qudt + name)
      expect(graph.countQuads(null, term, null, null)).toBe(0)
      expect(graph.countQuads(term, null, null, null)).toBe(0)
      expect(graph.countQuads(null, null, term, null)).toBe(0)
    }
  })

  it('states media types on distributions only', async () => {
    const graph = await dataGraph()
    const stated = graph.getQuads(null, n(NS.dcat + 'mediaType'), null, null)
    expect(stated.length).toBeGreaterThan(0)
    for (const { subject } of stated)
      expect(
        graph.countQuads(subject, n(NS.rdf + 'type'), n(NS.dcat + 'Distribution'), null),
        subject.value,
      ).toBe(1)
  })

  it('rejects a setting that violates its value shape', async () => {
    const graph = merge(await dataGraph())
    const setting = n(BASE + 'workflow/instance/aplus-37#setting-pressForce')
    graph.removeQuads(graph.getQuads(setting, n(NS.qudt + 'hasUnit'), null, null))
    await expect(validateSeedGraph(graph)).rejects.toThrow(/does not satisfy the shapes/)
  })

  it('rejects a laminate used by two runs', async () => {
    const graph = merge(await dataGraph())
    graph.addQuad(
      df.quad(n(BASE + 'workflow/instance/demo-5.7#load'), n(NS.prov + 'used'), n(exampleLaminate)),
    )
    await expect(validateSeedGraph(graph)).rejects.toThrow(/more than one run/)
  })

  it('never overwrites a nonempty dataset', async () => {
    const calls: string[] = []
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      calls.push((init?.method ?? 'GET') + ' ' + url)
      if (url.endsWith('/sparql')) return Response.json({ boolean: true })
      return new Response('', { status: 200 })
    }) as unknown as typeof fetch
    await expect(seed({ url: 'http://fuseki.test', dataset: 'vpd', fetcher })).resolves.toEqual({
      seeded: false,
      triples: 0,
    })
    expect(calls.some((c) => c.includes('/vpd/data'))).toBe(false)
  })

  it('uploads the validated graph once into an empty dataset', async () => {
    const uploads: string[] = []
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/sparql')) return Response.json({ boolean: false })
      if (url.includes('/vpd/data')) uploads.push(String(init?.body))
      return new Response('', { status: 200 })
    }) as unknown as typeof fetch
    const result = await seed({ url: 'http://fuseki.test', dataset: 'vpd', fetcher })
    const expected: Store = await buildSeedGraph(DATA)
    expect(result).toEqual({ seeded: true, triples: expected.size })
    expect(uploads).toHaveLength(1)
    expect(uploads[0]).toContain('<' + exampleRun + '>')
  })
})
