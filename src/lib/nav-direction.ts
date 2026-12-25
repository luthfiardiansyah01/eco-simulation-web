/** How deep each page sits, to tell going further from going back. */
const DEPTH: Record<string, number> = {
  '': 0,
  region: 1,
  mission: 2,
  briefing: 3,
  play: 4,
  learn: 5,
}

// Every other page is one step from home.
const depthOf = (path: string) => DEPTH[path.split(/[/?#]/)[1] ?? ''] ?? 1

export type NavType = 'nav-forward' | 'nav-back'

/** The slide for a move between two pages, or none within the same level. */
export function navType(from: string | null, to: string): NavType | null {
  if (!from || !to.startsWith('/')) return null
  const change = depthOf(to) - depthOf(from)
  return change > 0 ? 'nav-forward' : change < 0 ? 'nav-back' : null
}
