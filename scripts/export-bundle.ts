import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { serialize } from '../src/domain/rdf'
import { buildSeedGraph, validateSeedGraph } from './seed'

/**
 * Writes the validated data/ graph to one N-Triples file for a manual load into a Fuseki dataset
 * (Fuseki UI upload, or a Graph Store request you run yourself). No network access.
 */
export async function exportBundle(target = 'vpd-bundle.nt') {
  const graph = await buildSeedGraph()
  await validateSeedGraph(graph)
  await writeFile(target, serialize(graph), 'utf8')
  console.log('Wrote ' + graph.size + ' validated triples to ' + target + '.')
  return graph.size
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  exportBundle(process.argv[2]).catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
