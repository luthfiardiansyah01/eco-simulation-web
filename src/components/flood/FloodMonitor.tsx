'use client'

import { useState } from 'react'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import LiveView from './LiveView'
import RainPanel from './RainPanel'
import SimulationView from './SimulationView'

type Mode = 'simulation' | 'live'

export default function FloodMonitor() {
  const { t } = useI18n()
  const { play } = useSound()
  const [mode, setMode] = useState<Mode>('simulation')

  const choose = (next: Mode) => {
    if (next === mode) return
    play('click')
    setMode(next)
  }

  return (
    <div className="space-y-5">
      <div role="group" aria-label={t('Sumber data')} className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-[var(--text-muted)]">{t('Sumber data')}</span>
        {(
          [
            ['simulation', 'Simulasi'],
            ['live', 'Data resmi'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => choose(id)}
            className={`badge cursor-pointer ${mode === id ? 'badge-teal' : 'badge-gray'}`}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {mode === 'simulation' ? <SimulationView /> : <LiveView />}

      <RainPanel />
    </div>
  )
}
