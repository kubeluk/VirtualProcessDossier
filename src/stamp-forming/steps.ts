import { NS } from './namespaces'

const KNOWN: Record<string, string> = {
  heating: 'var(--step-1)',
  pressing: 'var(--step-2)',
  gripping: 'var(--step-3)',
  photographLaminate: 'var(--step-4)',
  inspection: 'var(--step-4)',
  load: 'var(--step-6)',
  unload: 'var(--step-6)',
}
const PALETTE = ['var(--step-5)', 'var(--step-4)', 'var(--step-6)']
/** Transfers stay neutral. The same step of another setup (activity:heatingFofa, activity:runIct)
 * has the colour of its base step. */
export function stepColor(activity: string): string | undefined {
  if (!activity.startsWith(NS.activity)) return undefined
  const local = activity.slice(NS.activity.length).replace(/(Fofa|Ict)$/, '')
  if (KNOWN[local]) return KNOWN[local]
  if (/^(move|observe)/.test(local)) return 'var(--step-idle)'
  let hash = 0
  for (const c of local) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return PALETTE[Math.abs(hash) % PALETTE.length]
}
