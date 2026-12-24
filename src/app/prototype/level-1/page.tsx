import type { Metadata } from 'next'
import StageBPrototype from '@/components/game/StageBPrototype'

// For classroom trials only: not linked from the game and not indexed.
export const metadata: Metadata = {
  title: 'Prototipe Level 1 — VRASS',
  robots: { index: false, follow: false },
}

export default function PrototypeLevelOnePage() {
  return (
    <main className="min-h-screen p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <StageBPrototype />
      </div>
    </main>
  )
}
