'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useSound } from '@/components/audio/SoundProvider'
import { BackLink } from '@/components/layout/Navigation'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { newAttemptId } from '@/lib/gameplay/session'
import { createClient } from '@/lib/supabase/client'

const MAX_COMMENT = 300

const QUESTIONS = [
  {
    name: 'role',
    title: 'Siapa kamu?',
    options: [
      { value: 'student', emoji: '🎒', label: 'Siswa' },
      { value: 'teacher', emoji: '🍎', label: 'Guru' },
      { value: 'resident', emoji: '🏘️', label: 'Warga' },
    ],
  },
  {
    name: 'ease',
    title: 'Apakah mudah dimengerti?',
    options: [
      { value: '1', emoji: '😵', label: 'Bingung' },
      { value: '2', emoji: '🤔', label: 'Lumayan' },
      { value: '3', emoji: '😄', label: 'Mudah' },
    ],
  },
  {
    name: 'fun',
    title: 'Apakah seru?',
    options: [
      { value: '1', emoji: '😴', label: 'Bosan' },
      { value: '2', emoji: '🙂', label: 'Biasa' },
      { value: '3', emoji: '🤩', label: 'Seru' },
    ],
  },
] as const

type Answers = Partial<Record<(typeof QUESTIONS)[number]['name'], string>>
type State = 'idle' | 'sending' | 'sent' | 'error'

export default function FeedbackForm() {
  const { t } = useI18n()
  const { play } = useSound()
  const [answers, setAnswers] = useState<Answers>({})
  const [comment, setComment] = useState('')
  const [state, setState] = useState<State>('idle')
  // The same id on a retry, so one form is stored once.
  const id = useRef<string | null>(null)
  const complete = QUESTIONS.every((question) => answers[question.name])

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!complete || state === 'sending') return
    setState('sending')
    id.current ??= newAttemptId()
    try {
      const { error } = await createClient().rpc('submit_feedback', {
        p_id: id.current,
        p_role: answers.role,
        p_ease: Number(answers.ease),
        p_fun: Number(answers.fun),
        p_comment: comment,
      })
      if (error) throw error
      setState('sent')
    } catch (error) {
      console.error('submit_feedback failed', error)
      setState('error')
    }
  }

  return (
    <main className="min-h-dvh p-5">
      <div className="mx-auto max-w-md space-y-4">
        <BackLink href="/" label={t('Beranda')} />
        <h1 className="text-2xl font-bold text-foreground">{t('💬 Beri Masukan')}</h1>

        {state === 'sent' ? (
          <p role="status" className="feedback-pop eco-card p-5 text-center text-lg text-foreground">
            {t('🎉 Terima kasih! Masukanmu sudah terkirim.')}
          </p>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <p className="text-sm text-[var(--text-muted)]">
              {t('Ini versi uji coba. Tiga ketukan saja, tanpa nama.')}
            </p>
            {QUESTIONS.map((question) => (
              <fieldset key={question.name} className="eco-card p-4">
                <legend className="sr-only">{t(question.title)}</legend>
                <p aria-hidden="true" className="mb-3 text-sm font-semibold text-foreground">
                  {t(question.title)}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {question.options.map((option) => (
                    <label
                      key={option.value}
                      className="flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-xl border border-[var(--border-card)] p-2 text-center text-foreground transition-transform active:scale-95 has-checked:border-emerald-400 has-checked:bg-emerald-500/20 has-focus-visible:outline-2"
                    >
                      <input
                        type="radio"
                        className="sr-only"
                        name={question.name}
                        value={option.value}
                        checked={answers[question.name] === option.value}
                        onChange={() => {
                          play('click')
                          setAnswers((current) => ({ ...current, [question.name]: option.value }))
                        }}
                      />
                      <span aria-hidden="true" className="text-2xl">{option.emoji}</span>
                      <span className="text-sm font-semibold">{t(option.label)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <label className="eco-card block p-4 text-sm font-semibold text-foreground">
              {t('Apa yang membingungkan atau ingin diubah? (boleh kosong)')}
              <textarea
                value={comment}
                maxLength={MAX_COMMENT}
                rows={3}
                onChange={(event) => setComment(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[var(--border-card)] bg-[var(--surface-muted)] p-3 text-base font-normal"
              />
              <span className="block text-xs font-normal text-[var(--text-muted)]">
                {t('Jangan tulis nama, nomor telepon, atau nama sekolah.')}
              </span>
            </label>
            {state === 'error' && (
              <p role="alert" className="text-sm text-amber-400">
                {t('Belum terkirim. Periksa internet, lalu coba lagi.')}
              </p>
            )}
            <button
              type="submit"
              disabled={!complete || state === 'sending'}
              className="eco-btn-primary min-h-14 w-full text-base font-bold disabled:opacity-40"
            >
              {state === 'sending' ? t('Mengirim...') : t('Kirim masukan')}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
