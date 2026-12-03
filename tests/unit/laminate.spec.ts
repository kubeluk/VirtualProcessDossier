import { expect, it } from 'vitest'
import { LENGTH, WIDTH, readLaminate, sizeText, sizeValue } from '../../src/stamp-forming/laminate'
import { parse } from '../../src/domain/rdf'
import { NS } from '../../src/stamp-forming/namespaces'
import { dataGraph, exampleLaminate } from '../helpers'

it('reads the CQ4 laminate: size, layup, ten plies with two film plies, needle points', async () => {
  const view = readLaminate(await dataGraph(), exampleLaminate)
  expect([view.identifier, view.material, view.layupLabel]).toEqual([
    '70F_1.1',
    'A+ PA6-GF70 & Folie',
    '[0/45/F/-45/90]s',
  ])
  expect(sizeText(view)).toBe('400 × 400 × 2 mm')
  expect(view.sizes.map((s) => s.kind)).toEqual([LENGTH, WIDTH, NS.kind + 'Thickness'])
  expect([sizeValue(view, LENGTH), sizeValue(view, WIDTH)]).toEqual([400, 400])
  expect(view.plies).toHaveLength(10)
  expect(view.plies.map((p) => (p.film ? 'F' : Number(p.orientation)))).toEqual([
    0,
    45,
    'F',
    -45,
    90,
    90,
    -45,
    'F',
    45,
    0,
  ])
  expect(
    view.plies.filter((p) => !p.film).every((p) => p.fiberType === 'GF' && p.fraction === '70.0'),
  ).toBe(true)
  expect(view.plies[2]).toMatchObject({
    polymer: 'PA6',
    fiberType: '',
    fraction: '0.0',
    orientation: '',
  })
  expect(view.needles).toHaveLength(8)
  expect(view.needles[0]).toMatchObject({
    x: '185.0',
    y: '110.0',
    unit: 'mm',
    reference: NS.laminate + 'origin',
  })
})

it('keeps missing laminate parts empty instead of inventing them', () => {
  const uri = 'urn:test:laminate'
  const view = readLaminate(parse(`<${uri}> a <${NS.for}Laminate> .`), uri)
  expect(view.plies).toEqual([])
  expect(view.sizes).toEqual([])
  expect(view.needles).toEqual([])
  expect(sizeText(view)).toBe('')
  expect(sizeValue(view, LENGTH)).toBeNaN()
})
