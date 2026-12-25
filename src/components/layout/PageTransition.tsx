'use client'

import { ViewTransition } from 'react'
import { usePathname } from 'next/navigation'

// Links say which way they go; anything else is a plain fade.
const SLIDE = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'page-fade' }

/**
 * Slides or fades from page to page with the browser's view transitions. A
 * browser without them changes the page at once.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <ViewTransition key={pathname} enter={SLIDE} exit={SLIDE} update="none" default="none">
      <div className="min-h-screen">{children}</div>
    </ViewTransition>
  )
}
