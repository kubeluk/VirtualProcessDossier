import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validateGraph } from '../../src/domain/validation'
import { parse } from '../../src/domain/rdf'
import { STAMP_FORMING } from '../../src/stamp-forming/namespaces'
import { readStore } from '../helpers'

const SRC = resolve(process.cwd(), 'src')
const FIXTURE = resolve(process.cwd(), 'tests/fixtures/injection-moulding.ttl')

describe('the general UI', () => {
  it('knows nothing about stamp forming; only main.ts connects the two', async () => {
    const files = (await readdir(SRC, { recursive: true })).filter(
      (f) => /\.(ts|vue|css)$/.test(f) && !f.startsWith('stamp-forming') && f !== 'main.ts',
    )
    expect(files.length).toBeGreaterThan(30)
    const prefixes = Object.keys(STAMP_FORMING).join('|')
    const forbidden = new RegExp(
      `stamp-?forming|laminate|gripper|purl\\.org/for/|\\b(${prefixes}):[a-zA-Z]|\\bNS\\.(${prefixes})\\b`,
      'i',
    )
    for (const f of files) {
      const lines = (await readFile(resolve(SRC, f), 'utf8')).split('\n')
      expect(
        lines.filter((line) => forbidden.test(line)),
        f,
      ).toEqual([])
    }
  })

  it('is tested with a run of another process that follows VPD-AP and uses no for: terms', async () => {
    const text = await readFile(FIXTURE, 'utf8')
    expect(text).not.toContain('purl.org/for/')
    const report = await validateGraph(parse(text), await readStore('vpd-ap/vpd-ap-shapes.ttl'))
    expect(report.messages).toEqual([])
    expect(report.conforms).toBe(true)
  })
})
