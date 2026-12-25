'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { Achievement } from '@/types'
import { usePreferences, useI18n } from '@/components/settings/PreferencesProvider'
import { useReducedMotion } from '@/components/settings/use-reduced-motion'
import { localizeAchievement } from '@/lib/i18n-content'

export default function AchievementToast({ achievements }: { achievements: Achievement[] }) {
  const { notifications } = usePreferences()
  const { language, t } = useI18n()
  const reduced = useReducedMotion()
  if (!notifications) return null

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      <AnimatePresence>
        {achievements.map((achievement) => {
          const a = localizeAchievement(achievement, language)
          return (
          <motion.div
            key={a.id}
            initial={reduced ? false : { opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduced ? 0 : 80 }}
            transition={{ duration: reduced ? 0 : 0.3 }}
            className="bg-yellow-900/90 border border-yellow-500 rounded px-4 py-3 flex items-center gap-3 min-w-[240px] font-mono text-xs"
          >
            <span className="text-2xl">{a.icon}</span>
            <div>
              <p className="text-yellow-400 font-bold tracking-widest">{t('PENCAPAIAN TERBUKA')}</p>
              <p className="text-white">{a.title}</p>
              <p className="text-gray-400">{a.description}</p>
            </div>
          </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
