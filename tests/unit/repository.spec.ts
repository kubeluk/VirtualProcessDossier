import { describe, expect, it, vi } from 'vitest'
import { LaminateRepository } from '../../src/stamp-forming/queries'
import { KnowledgeRepository } from '../../src/services/repository'
import { Store, df, n } from '../../src/domain/rdf'
import { NS } from '../../src/stamp-forming/namespaces'

function recording() {
  const requests: { url: string; body: URLSearchParams }[] = []
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const body = init?.body as URLSearchParams
    requests.push({ url: String(input), body })
    const text = body.get('query') ?? ''
    if (/\bASK\b/.test(text)) return Response.json({ boolean: true })
    if (/\bCONSTRUCT\b/.test(text))
      return new Response('', { headers: { 'Content-Type': 'text/turtle' } })
    if (body.has('update')) return new Response(null, { status: 204 })
    return Response.json({ results: { bindings: [] } })
  }) as unknown as typeof fetch
  return { requests, repo: new KnowledgeRepository('/sparql', '/update', fetcher) }
}

describe('knowledge repository', () => {
  it('reads only through the relative /sparql endpoint', async () => {
    const { requests, repo } = recording()
    const run = 'http://purl.org/for/workflow/instance/aplus-37#it'
    await Promise.all([
      repo.getReferenceGraph(),
      repo.stats(),
      repo.listRuns({ study: 'http://purl.org/for/study/x#it', search: 'A+ "film"' }),
      repo.getRunContext(run),
      repo.listDatasets({
        run,
        parameter: NS.param + 'pressForce',
        operator: '>=',
        value: '900',
        film: '1',
      }),
      repo.datasetFacets(),
      repo.getDatasetContext('http://purl.org/for/vpd#aplus-37-37-kraft-3-ds'),
      new LaminateRepository(repo).listLaminates({ search: 'PA6' }),
      new LaminateRepository(repo).getLaminate('http://purl.org/for/laminate/aplus-37#it'),
      repo.getEntityMetadata(run),
    ])
    expect(requests.length).toBeGreaterThan(10)
    expect(new Set(requests.map((r) => r.url))).toEqual(new Set(['/sparql']))
    expect(requests.every((r) => r.body.has('query') && !r.body.has('update'))).toBe(true)
  })

  it('keeps the guarded write path to /update for upcoming write features', async () => {
    const { requests, repo } = recording()
    const graph = new Store([df.quad(n('urn:test:a'), n(NS.rdfs + 'label'), df.literal('A'))])
    await expect(
      repo.guardedInsert(graph, 'FILTER NOT EXISTS { <urn:test:a> ?p ?o }'),
    ).resolves.toBe(true)
    expect(requests[0]!.url).toBe('/update')
    expect(requests[0]!.body.get('update')).toMatch(
      /INSERT \{ <urn:test:a> .*\} WHERE \{ FILTER NOT EXISTS/s,
    )
    expect(requests[1]!.url).toBe('/sparql')
    expect(requests[1]!.body.get('query')).toMatch(/ASK \{ <urn:test:a>/)
  })

  it('rejects unsafe filter values before sending anything', async () => {
    const { requests, repo } = recording()
    await expect(repo.listRuns({ study: 'x> } DROP ALL #' })).rejects.toThrow()
    await expect(repo.getRunContext('not an iri')).rejects.toThrow()
    await expect(
      repo.listDatasets({ parameter: NS.param + 'pressForce', operator: '>=', value: '1 || true' }),
    ).resolves.toBeDefined()
    // A non-numeric value is compared as text, never spliced into the query.
    expect(requests.at(-1)!.body.get('query') ?? requests.at(-2)!.body.get('query')).toContain(
      '"1 || true"',
    )
    expect(requests.filter((r) => r.body.get('query')?.includes('DROP'))).toHaveLength(0)
  })

  it('reports failed requests clearly', async () => {
    const repo = new KnowledgeRepository(
      '/sparql',
      '/update',
      (async () => new Response('', { status: 502 })) as unknown as typeof fetch,
    )
    await expect(repo.stats()).rejects.toThrow('The knowledge graph request failed (502)')
  })
})
