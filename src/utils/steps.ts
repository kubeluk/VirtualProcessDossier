import { extension } from '../extension'

const PALETTE = [1, 2, 3, 4, 5, 6].map((i) => `var(--step-${i})`)
/** A stable colour per workflow activity: chosen by the use case, else computed from the URI. */
export function stepColor(activity: string): string {
  const chosen = extension().stepColor?.(activity)
  if (chosen) return chosen
  let hash = 0
  for (const c of activity) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return PALETTE[Math.abs(hash) % PALETTE.length]!
}
