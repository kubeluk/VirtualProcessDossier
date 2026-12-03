import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import canonize from 'rdf-canonize'
import { Store, parse, serialize } from '../src/domain/rdf'
import { BASE, NS } from '../src/stamp-forming/namespaces'
import { buildSeedGraph } from '../scripts/seed'

/** The documented example run (docs/competency-questions.md). */
export const exampleRun = BASE + 'workflow/instance/aplus-37#it'
export const exampleLaminate = BASE + 'laminate/aplus-37#it'
export const kraft3 = NS.dossier + 'aplus-37-37-kraft-3-ds'
export const topTemperature = NS.dossier + 'aplus-37-23-t-o-ds'
export const bottomTemperature = NS.dossier + 'aplus-37-24-t-u-ds'
// Tests run from the repository root; jsdom suites have no file: import.meta.url.
export const DATA = resolve(process.cwd(), 'data')
export const readStore = async (file: string) => parse(await readFile(resolve(DATA, file), 'utf8'))
let seedGraph: Promise<Store> | undefined
/** The complete seed graph of data/, parsed once per test file. */
export const dataGraph = () => (seedGraph ??= buildSeedGraph(DATA))
// The trusted fixtures contain many repeated quantity structures.
export const canonical = (g: Store) =>
  canonize.canonize(serialize(g), {
    algorithm: 'RDFC-1.0',
    inputFormat: 'application/n-quads',
    maxDeepIterations: 100000,
  })
