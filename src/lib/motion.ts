/** Whether the player or the device asks for less animation. */
export const MOTION_KEY = 'ecosim_reduce_motion'

const QUERY = '(prefers-reduced-motion: reduce)'

export function motionReduced(): boolean {
  if (typeof window === 'undefined') return false
  // Set from the in-app setting, before paint by the script in the layout.
  if (document.documentElement.dataset.motion === 'reduce') return true
  return window.matchMedia?.(QUERY).matches === true
}

export function subscribeMotion(onChange: () => void): () => void {
  const media = window.matchMedia?.(QUERY)
  media?.addEventListener('change', onChange)
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-motion'] })
  return () => {
    media?.removeEventListener('change', onChange)
    observer.disconnect()
  }
}
