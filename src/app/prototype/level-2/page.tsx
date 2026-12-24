import type { Metadata } from 'next'
import ForestSeasonsPrototype from '@/components/game/ForestSeasonsPrototype'

// For classroom trials only: not linked from the game and not indexed.
export const metadata: Metadata = {
  title: 'Prototipe Level 2 — VRASS',
  robots: { index: false, follow: false },
}

export default function PrototypeLevelTwoPage() {
  return (
    <main className="min-h-screen p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <ForestSeasonsPrototype />
      </div>
    </main>
  )
}
