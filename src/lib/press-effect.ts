import { motionReduced } from '@/lib/motion'

/**
 * A ripple from where the finger lands, on the nearest element marked
 * `data-press`. Attach to a parent's onPointerDown, so links and buttons need
 * no code of their own. It is decoration only and never delays the tap.
 */
export function pressEffect(event: {
  target: EventTarget | null
  clientX: number
  clientY: number
}): void {
  if (!(event.target instanceof Element) || motionReduced()) return
  const control = event.target.closest<HTMLElement>('[data-press]')
  if (!control) return

  const box = control.getBoundingClientRect()
  // Large enough to reach the far corner from wherever it starts.
  const size = 2 * Math.hypot(box.width, box.height)
  const ripple = document.createElement('span')
  ripple.className = 'press-ripple'
  ripple.setAttribute('aria-hidden', 'true')
  ripple.style.width = ripple.style.height = `${size}px`
  ripple.style.left = `${event.clientX - box.left - size / 2}px`
  ripple.style.top = `${event.clientY - box.top - size / 2}px`

  const clear = () => {
    ripple.remove()
    if (!control.querySelector('.press-ripple')) control.classList.remove('is-pressed')
  }
  ripple.addEventListener('animationend', clear, { once: true })
  // In case the animation never runs, for example on a hidden page.
  window.setTimeout(clear, 900)

  control.classList.add('is-pressed')
  control.appendChild(ripple)
}
