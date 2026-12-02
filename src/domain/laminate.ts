import { NS, objects, object, value, list, label, unit, human, isType } from './rdf'
import type { Store, Term } from './rdf'

export interface Ply {
  tape: string
  polymer: string
  fiberType: string
  fraction: string
  orientation: string
  /** A film ply is pure polymer: fibre mass fraction 0 %, no fibre type, no orientation. */
  film: boolean
}
export interface Size {
  kind: string
  label: string
  value: string
  unit: string
}
export interface Needle {
  uri: string
  label: string
  x: string
  y: string
  unit: string
  reference: string
}
export interface LaminateView {
  uri: string
  identifier: string
  material: string
  sizes: Size[]
  layup: string
  layupLabel: string
  plies: Ply[]
  pliesError: string
  needles: Needle[]
}
export const LENGTH = NS.kind + 'Length'
export const WIDTH = NS.kind + 'Width'
const SIZE_ORDER = [LENGTH, WIDTH, NS.kind + 'Thickness']
const trailing = (iri: string) => Number(iri.match(/(\d+)\D*$/)?.[1] ?? Number.MAX_SAFE_INTEGER)

/** Reads a laminate of the VPD laminate pattern (CQ4). Missing parts stay empty, never defaulted. */
export function readLaminate(g: Store, uri: string): LaminateView {
  const layupTerm =
    objects(g, uri, NS.prov + 'wasDerivedFrom').find((t) => isType(g, t, NS.for + 'Layup')) ??
    object(g, uri, NS.prov + 'wasDerivedFrom')
  const derivations = layupTerm ? objects(g, layupTerm, NS.prov + 'qualifiedDerivation') : []
  let plies: Ply[] = []
  let pliesError = ''
  try {
    plies = list(g, object(g, layupTerm, NS.parameter + 'tapeStack')).map((tape) => {
      const derivation = derivations.find((d) => value(g, d, NS.prov + 'entity') === tape.value)
      const fraction = value(
        g,
        object(g, tape, NS.parameter + 'hasFiberMassFraction'),
        NS.qudt + 'value',
      )
      return {
        tape: tape.value,
        polymer: value(g, tape, NS.parameter + 'polymer'),
        fiberType: value(g, tape, NS.parameter + 'fiberType'),
        fraction,
        orientation: value(
          g,
          object(g, derivation, NS.parameter + 'fiberOrientation'),
          NS.qudt + 'value',
        ),
        film: fraction !== '' && Number(fraction) === 0,
      }
    })
  } catch (e) {
    pliesError = e instanceof Error ? e.message : String(e)
  }
  const sizes = objects(g, uri, NS.geo + 'hasSize')
    .map((q: Term) => {
      const kind = value(g, q, NS.qudt + 'hasQuantityKind')
      return {
        kind,
        label: human(kind),
        value: value(g, q, NS.qudt + 'value'),
        unit: unit(value(g, q, NS.qudt + 'hasUnit')),
      }
    })
    .sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a.kind),
        ib = SIZE_ORDER.indexOf(b.kind)
      return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib)
    })
  const needles = objects(g, uri, NS.parameter + 'hasNeedlePoint')
    .map((point) => ({
      uri: point.value,
      label: value(g, point, NS.rdfs + 'label'),
      x: value(g, point, NS.for + 'x'),
      y: value(g, point, NS.for + 'y'),
      unit: unit(value(g, point, NS.qudt + 'hasUnit')),
      reference: value(g, point, NS.parameter + 'referencePoint'),
    }))
    .sort((a, b) => trailing(a.uri) - trailing(b.uri) || a.uri.localeCompare(b.uri))
  return {
    uri,
    identifier: value(g, uri, NS.dct + 'identifier'),
    material: value(g, uri, NS.rdfs + 'label'),
    sizes,
    layup: layupTerm?.value ?? '',
    layupLabel: layupTerm ? label(g, layupTerm) : '',
    plies,
    pliesError,
    needles,
  }
}
/** The size of the given quantity kind (a URI), NaN when the laminate states none. */
export const sizeValue = (view: LaminateView | undefined, kind: string) =>
  Number(view?.sizes.find((s) => s.kind === kind)?.value ?? NaN)
export const sizeText = (view: LaminateView) =>
  view.sizes.length
    ? view.sizes.map((s) => s.value.replace(/\.0+$/, '')).join(' × ') +
      ' ' +
      (view.sizes[0]?.unit ?? '')
    : ''
