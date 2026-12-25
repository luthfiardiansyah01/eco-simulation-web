'use client'

import { usePathname } from 'next/navigation'

/**
 * A short entrance for each page. It is CSS only, so the page is not held
 * invisible while JavaScript loads.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div key={pathname} className="page-enter min-h-screen">
      {children}
    </div>
  )
}
