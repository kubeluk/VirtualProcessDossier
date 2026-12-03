import { label, list, object, value } from '../domain/rdf'
import type { Store, Term } from '../domain/rdf'
import * as core from '../domain/model'
import { NS } from './namespaces'

export interface ProfilePoint {
  position: string
  positionUnit: string
  speed: string
  speedUnit: string
}
/** A setting that may belong to one gripper, or have a profile. */
export interface Setting extends core.Setting {
  gripper: string
  referencePoint: string
  profile: ProfilePoint[]
}
export function withDetails(g: Store, setting: core.Setting): Setting {
  let profile: ProfilePoint[] = []
  try {
    profile = list(g, object(g, setting.uri, NS.for + 'profile')).map((point) => {
      const position = object(g, point, NS.for + 'position')
      const speed = object(g, point, NS.for + 'speed')
      return {
        position: value(g, position, NS.qudt + 'value'),
        positionUnit: core.unitOf(g, position),
        speed: value(g, speed, NS.qudt + 'value'),
        speedUnit: core.unitOf(g, speed),
      }
    })
  } catch {
    // A malformed list stays visible through the raw value and the metadata view.
  }
  return {
    ...setting,
    gripper: value(g, setting.uri, NS.for + 'gripper'),
    referencePoint: value(g, setting.uri, NS.for + 'referencePoint'),
    profile,
  }
}
export const trailingNumber = (iri: string) => Number(iri.match(/(\d+)\D*$/)?.[1] ?? NaN)
function compareSettings(a: Setting, b: Setting) {
  if (!a.gripper !== !b.gripper) return a.gripper ? 1 : -1
  if (a.gripper && b.gripper) return trailingNumber(a.gripper) - trailingNumber(b.gripper)
  return a.label.localeCompare(b.label)
}
/** Settings with their details, gripper settings last and in gripper order. */
export const detailed = (g: Store, settings: core.Setting[]) =>
  settings.map((s) => withDetails(g, s)).sort(compareSettings)
export const settingsOf = (g: Store, instance: Term | string | undefined) =>
  detailed(g, core.settingsOf(g, instance))
export const settingsForChannel = (g: Store, run: string, channel: core.Channel) =>
  core
    .settingsForChannel(g, run, channel)
    .map((c) => ({ slice: c.slice, settings: detailed(g, c.settings) }))

/** A gripper setting only concerns the sensors on its own gripper (CQ7). */
export function settingAppliesTo(g: Store, setting: core.Setting, host: string) {
  const gripper = value(g, setting.uri, NS.for + 'gripper')
  return !gripper || gripper === host
}
export const isGripperSetting = (g: Store, setting: core.Setting) =>
  !!value(g, setting.uri, NS.for + 'gripper')
export const gripperNote = (g: Store, host: string) =>
  `Gripper settings are shown for ${label(g, host)} only, the gripper this sensor sits on.`

export interface GripperPosition {
  gripper: string
  number: number
  side: 'right' | 'left' | 'top' | 'bottom' | ''
  offset: number
  unit: string
  setting: string
}
export function gripperPositions(settings: Setting[]): GripperPosition[] {
  return settings
    .filter((s) => s.parameter === NS.param + 'gripperPosition' && s.gripper && s.numeric)
    .map((s) => {
      const side = s.referencePoint.match(/side-(right|left|top|bottom)$/)?.[1] ?? ''
      return {
        gripper: s.gripper,
        number: trailingNumber(s.gripper),
        side: side as GripperPosition['side'],
        offset: Number(s.value),
        unit: s.unit,
        setting: s.uri,
      }
    })
    .sort((a, b) => a.number - b.number)
}
