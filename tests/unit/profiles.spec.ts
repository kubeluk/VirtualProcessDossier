import { beforeAll, describe, expect, it } from 'vitest'
import { access } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { Store, n, objects } from '../../src/domain/rdf'
import { BASE, NS } from '../../src/stamp-forming/namespaces'
import { seedFiles } from '../../scripts/seed'
import { DATA, dataGraph, readStore } from '../helpers'

const vpdAp = 'http://purl.org/vpd/application-profile#it'
const stampForming = BASE + 'application-profile#it'
const catalog = NS.dossier + 'it'
const conformsTo = NS.dct + 'conformsTo'

describe('application profiles', () => {
  let profiles: Store
  beforeAll(async () => {
    profiles = await readStore('profiles.ttl')
  })

  /** The files of a profile, as paths in this repository. */
  const files = (profile: string, role?: string) =>
    objects(profiles, profile, NS.prof + 'hasResource')
      .filter(
        (r) =>
          !role ||
          objects(profiles, r, NS.prof + 'hasRole').some(
            (x) => x.value === NS.prof + 'role/' + role,
          ),
      )
      .flatMap((r) => objects(profiles, r, NS.prof + 'hasArtifact'))
      .map((a) => a.value.split('/main/')[1] ?? a.value)

  it('build the stamp forming profile on VPD-AP', () => {
    const bases = objects(profiles, stampForming, NS.prof + 'isProfileOf').map((t) => t.value)
    expect(bases).toContain(vpdAp)
    for (const profile of [vpdAp, stampForming])
      expect(
        profiles.countQuads(n(profile), n(NS.rdf + 'type'), n(NS.prof + 'Profile'), null),
      ).toBe(1)
  })

  it('list every shape file in exactly one profile', async () => {
    const shapeFiles = (await seedFiles(DATA))
      .filter((f) => basename(f).includes('shapes'))
      .map((f) => 'data/' + f)
    const listed = [vpdAp, stampForming].flatMap((p) => files(p, 'constraints'))
    expect(listed.sort()).toEqual(shapeFiles.sort())
  })

  it('list only files that exist', async () => {
    const listed = [vpdAp, stampForming].flatMap((p) => files(p))
    expect(listed.length).toBeGreaterThan(0)
    for (const file of listed)
      await expect(access(resolve(DATA, '..', file)), file).resolves.toBeUndefined()
  })

  it('are named by the catalog in catalog.ttl and not by distributions', async () => {
    const own = await readStore('catalog.ttl')
    expect(objects(own, catalog, conformsTo).map((t) => t.value)).toEqual([stampForming])
    const graph = await dataGraph()
    expect(graph.getSubjects(n(conformsTo), n(stampForming), null).map((t) => t.value)).toEqual([
      catalog,
    ])
    for (const { subject } of graph.getQuads(null, n(conformsTo), null, null))
      expect(graph.countQuads(subject, n(NS.rdf + 'type'), n(NS.dcat + 'Distribution'), null)).toBe(
        0,
      )
    const run = await readStore('demo-runs/run_20260401_142533/vpd.ttl')
    expect(run.countQuads(null, n(conformsTo), null, null)).toBe(0)
  })

  it('define general terms as vpd: and stamp forming terms as for:', async () => {
    const general = await readStore('vpd-ap/vocabulary.ttl')
    const specific = await readStore('stamp-forming/vocabulary-stamp-forming.ttl')
    const defined = (g: Store, ns: string) =>
      g.getSubjects(n(NS.rdf + 'type'), null, null).filter((t) => t.value.startsWith(ns))
    expect(defined(general, NS.vpd)).toHaveLength(3)
    expect(defined(general, NS.for)).toEqual([])
    expect(defined(specific, NS.vpd)).toEqual([])
    expect(defined(specific, NS.for).length).toBeGreaterThan(0)
    // Every vpd: or for: term in use is defined in its vocabulary.
    const graph = await dataGraph()
    const known = new Set(
      [...defined(general, NS.vpd), ...defined(specific, NS.for)].map((t) => t.value),
    )
    for (const q of graph.getQuads(null, null, null, null))
      for (const t of [q.subject, q.predicate, q.object])
        if (
          t.termType === 'NamedNode' &&
          (t.value.startsWith(NS.vpd) || t.value.startsWith(NS.for))
        )
          expect(known.has(t.value), t.value).toBe(true)
  })
})
