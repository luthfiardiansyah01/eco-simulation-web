/** Remembers that a first-visit guide has been shown. */
export function seenFlag(key: string) {
  // Storage can be blocked, for example in private browsing. This keeps a guide
  // from coming back while the app stays open.
  let seenThisVisit = false

  return {
    has(): boolean {
      if (seenThisVisit) return true
      try {
        return window.localStorage.getItem(key) === '1'
      } catch {
        return false
      }
    },
    mark(): void {
      seenThisVisit = true
      try {
        window.localStorage.setItem(key, '1')
      } catch {
        /* remembered for this visit only */
      }
    },
  }
}
