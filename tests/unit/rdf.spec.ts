import { expect, it } from 'vitest'
import { parseDateTime, seconds, interval, safeIri } from '../../src/domain/rdf'

it('reads xsd:dateTime with any fraction and offset', () => {
  expect(parseDateTime('2026-04-01T14:22:38.7+02:00')).toBe(Date.UTC(2026, 3, 1, 12, 22, 38, 700))
  expect(parseDateTime('2026-04-01T14:22:31.18+02:00')).toBe(Date.UTC(2026, 3, 1, 12, 22, 31, 180))
  expect(parseDateTime('2026-04-01T14:25:33Z')).toBe(Date.UTC(2026, 3, 1, 14, 25, 33))
  expect(parseDateTime('2026-04-01T14:25:33')).toBe(Date.UTC(2026, 3, 1, 14, 25, 33))
  expect(parseDateTime('2026-04-01')).toBeNaN()
  expect(parseDateTime('')).toBeNaN()
})

it('formats step windows and durations', () => {
  expect(seconds(168.26000000001)).toBe('168.26')
  expect(seconds(7.52)).toBe('7.52')
  expect(seconds(NaN)).toBe('–')
  expect(interval('2026-04-01T14:22:48.34+02:00', '2026-04-01T14:23:58.66+02:00')).toBe(
    '1 min 10.32 s',
  )
  expect(interval('', '')).toBe('Duration not recorded')
})

it('rejects resource addresses that could break out of a query', () => {
  expect(safeIri('http://purl.org/for/laminate/1#it')).toBe('<http://purl.org/for/laminate/1#it>')
  for (const bad of ['http://x> } DROP ALL #', 'not an iri', 'http://x y', '<http://x>'])
    expect(() => safeIri(bad)).toThrow()
})
