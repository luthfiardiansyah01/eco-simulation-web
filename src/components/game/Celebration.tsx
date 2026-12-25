'use client'

import { useReducedMotion } from '@/components/settings/use-reduced-motion'

const PIECES = 28

/** A short shower of leaves for a won mission. Nothing flashes, and it ends. */
export default function Celebration({ icons }: { icons: readonly string[] }) {
  if (useReducedMotion()) return null

  return (
    <div className="celebration" data-testid="celebration" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, index) => (
        <span
          key={index}
          style={{
            // Scattered but fixed, so every render draws the same pieces.
            left: `${(index * 41) % 96}%`,
            animationDelay: `${((index * 11) % PIECES) / 20}s`,
            animationDuration: `${1.9 + ((index * 3) % 7) * 0.15}s`,
          }}
        >
          {icons[index % icons.length]}
        </span>
      ))}
    </div>
  )
}
