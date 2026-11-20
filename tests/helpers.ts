import { readFile } from 'node:fs/promises'
import canonize from 'rdf-canonize'
import { BASE, Store, parse, merge, serialize } from '../src/domain/rdf'

export const sourceRun = BASE + 'workflow/instance/1#it'
export const readStore = async (file: string) =>
  parse(await readFile(new URL('../data/' + file, import.meta.url), 'utf8'))
export async function references() {
  return merge(
    ...(await Promise.all(
      ['workflow.ttl', 'system.ttl', 'properties.ttl', 'laminate.ttl', 'parameter.ttl'].map(
        readStore,
      ),
    )),
  )
}
export async function initializationSource() {
  return merge(await readStore('run-view-after-demo.ttl'), await readStore('plan.ttl'))
}
// The trusted fixtures contain many repeated quantity structures.
export const canonical = (g: Store) =>
  canonize.canonize(serialize(g), {
    algorithm: 'RDFC-1.0',
    inputFormat: 'application/n-quads',
    maxDeepIterations: 100000,
  })
