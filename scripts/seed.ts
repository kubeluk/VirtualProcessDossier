import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, join, relative } from 'node:path'
import { NS, Store, parse, serialize, subjects, objects, isType } from '../src/domain/rdf'
import { validateGraph } from '../src/domain/validation'

/** The stamp forming class, spelled out: the seed image contains only src/domain/. */
const LAMINATE = 'http://purl.org/for/terms#Laminate'

/** data/ next to this script (also inside the Docker seed stage, which copies data/ and scripts/). */
export const dataDirectory = () => fileURLToPath(new URL('../data/', import.meta.url))

/** Every Turtle file below data/, in any folder: models, shapes and the runs in data/demo-runs/. */
export async function seedFiles(directory = dataDirectory()): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ttl'))
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
    .sort()
}

export async function buildSeedGraph(directory = dataDirectory()): Promise<Store> {
  const graph = new Store()
  for (const file of await seedFiles(directory))
    graph.addQuads(
      parse(await readFile(join(directory, file), 'utf8')).getQuads(null, null, null, null),
    )
  return graph
}
export async function validateSeedGraph(graph: Store): Promise<void> {
  const errors: string[] = []
  const report = await validateGraph(graph, graph)
  if (!report.conforms)
    errors.push('The seed data does not satisfy the shapes in data/ (*shapes*.ttl):', ...report.messages)
  const usedLaminates = new Map<string, string>()
  for (const run of subjects(graph, NS.rdf + 'type', NS.wild + 'WorkflowInstance')) {
    if (objects(graph, run, NS.wild + 'hasState').length !== 1)
      errors.push('A seed run has no single state: ' + run.value)
    for (const instance of subjects(graph, NS.wild + 'inWorkflowInstance', run))
      for (const used of objects(graph, instance, NS.prov + 'used'))
        if (isType(graph, used, LAMINATE)) {
          const other = usedLaminates.get(used.value)
          if (other && other !== run.value)
            errors.push('A seed laminate is used by more than one run: ' + used.value)
          usedLaminates.set(used.value, run.value)
        }
  }
  if (errors.length) throw new Error(errors.join('\n'))
}
export async function seed(
  options: {
    url?: string
    dataset?: string
    password?: string
    fetcher?: typeof fetch
  } = {},
) {
  const request = options.fetcher ?? fetch
  const url = (options.url ?? process.env.FUSEKI_URL ?? 'http://localhost:3030').replace(/\/$/, '')
  const dataset = options.dataset ?? process.env.FUSEKI_DATASET ?? 'vpd'
  if (!/^[a-zA-Z0-9_-]+$/.test(dataset)) throw new Error('Invalid dataset name.')
  const headers = {
    Authorization:
      'Basic ' +
      Buffer.from('admin:' + (options.password ?? process.env.ADMIN_PASSWORD ?? 'admin')).toString(
        'base64',
      ),
  }
  let ready = false
  const deadline = Date.now() + 60000
  while (Date.now() < deadline) {
    try {
      const response = await request(url + '/$/ping', {
        headers,
        signal: AbortSignal.timeout(2000),
      })
      if (response.status === 401 || response.status === 403)
        throw new Error('Fuseki authentication failed.')
      if (response.ok) {
        ready = true
        break
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes('authentication')) throw e
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  if (!ready) throw new Error('Fuseki did not become ready within the startup timeout.')
  const status = await request(url + '/$/datasets/' + dataset, { headers })
  if (status.status === 404) {
    const response = await request(url + '/$/datasets', {
      method: 'POST',
      headers,
      body: new URLSearchParams({ dbName: dataset, dbType: 'tdb2' }),
    })
    if (!response.ok) throw new Error('Could not create Fuseki dataset: ' + response.status)
  } else if (!status.ok) throw new Error('Could not inspect Fuseki dataset: ' + status.status)
  const existing = await request(url + '/' + dataset + '/sparql', {
    method: 'POST',
    headers: { ...headers, Accept: 'application/sparql-results+json' },
    body: new URLSearchParams({ query: 'ASK { ?s ?p ?o }' }),
  })
  if (!existing.ok) throw new Error('Could not inspect existing graph.')
  if (((await existing.json()) as { boolean: boolean }).boolean) {
    console.log('Dataset ' + dataset + ' contains data; preserving it without seeding.')
    return { seeded: false, triples: 0 }
  }
  const graph = await buildSeedGraph()
  await validateSeedGraph(graph)
  const response = await request(url + '/' + dataset + '/data?default', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'text/turtle' },
    body: serialize(graph),
  })
  if (!response.ok) throw new Error('Seed upload failed: ' + response.status)
  console.log('Seeded ' + dataset + ' with ' + graph.size + ' triples from data/.')
  return { seeded: true, triples: graph.size }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  seed().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
