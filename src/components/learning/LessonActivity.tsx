'use client'

import { useState, type FormEvent } from 'react'
import { useSound } from '@/components/audio/SoundProvider'
import { useI18n } from '@/components/settings/PreferencesProvider'
import { scoreQuiz, type Lesson } from '@/data/lessons'
import { saveReflection, submitQuiz, type LessonSave } from '@/lib/supabase/lessons'

const SAVE_MESSAGES: Record<LessonSave, string> = {
  saved: 'Tersimpan.',
  guest: 'Kamu bermain sebagai tamu, jadi ini tidak disimpan.',
  unavailable: 'Penyimpanan belum tersedia, jadi ini tidak disimpan.',
  error: 'Gagal menyimpan. Periksa koneksi lalu coba lagi.',
}

export default function LessonActivity({
  lesson,
  savedReflection,
}: {
  lesson: Lesson
  savedReflection: string
}) {
  const { t, language } = useI18n()
  const { play } = useSound()

  const [answers, setAnswers] = useState<(number | undefined)[]>([])
  const [attemptId, setAttemptId] = useState('')
  const [quizSave, setQuizSave] = useState<LessonSave | 'saving' | null>(null)
  const [reflection, setReflection] = useState(savedReflection)
  const [reflectionSave, setReflectionSave] = useState<LessonSave | 'saving' | null>(null)

  const submitted = attemptId !== ''
  const complete = lesson.questions.every((_, index) => answers[index] !== undefined)

  async function send(id: string) {
    setQuizSave('saving')
    setQuizSave(await submitQuiz(id, lesson.regionId, lesson.level, answers as number[]))
  }

  function handleQuiz(event: FormEvent) {
    event.preventDefault()
    if (!complete || submitted) return
    play('success')
    const id = crypto.randomUUID()
    setAttemptId(id)
    void send(id)
  }

  function retake() {
    play('click')
    setAnswers([])
    setAttemptId('')
    setQuizSave(null)
  }

  async function handleReflection(event: FormEvent) {
    event.preventDefault()
    if (!reflection.trim()) return
    play('click')
    setReflectionSave('saving')
    setReflectionSave(await saveReflection(lesson.regionId, lesson.level, reflection.trim()))
  }

  return (
    <>
      <form onSubmit={handleQuiz} className="space-y-4">
        {lesson.questions.map((question, index) => {
          const correct = answers[index] === question.answer
          return (
            <fieldset key={question.prompt.id} className="eco-card p-5" data-testid={`question-${index}`}>
              <legend className="sr-only">{t('Pertanyaan {number}', { number: index + 1 })}</legend>
              <p className="mb-3 text-sm font-semibold text-foreground">
                {index + 1}. {question.prompt[language]}
              </p>
              <div className="space-y-2">
                {question.options.map((option, choice) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border transition active:scale-[0.98] border-[var(--border-card)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-foreground has-checked:border-[var(--accent-teal)]"
                  >
                    <input
                      type="radio"
                      name={`question-${index}`}
                      checked={answers[index] === choice}
                      disabled={submitted}
                      onChange={() => {
                        const next = [...answers]
                        next[index] = choice
                        setAnswers(next)
                      }}
                    />
                    <span>{option[language]}</span>
                  </label>
                ))}
              </div>
              {submitted && (
                <div className="result-in mt-3 text-sm" style={{ animationDelay: `${index * 0.25}s` }}>
                  <p className={`font-semibold ${correct ? 'feedback-pop' : ''}`} style={{ animationDelay: `${index * 0.25}s`, color: correct ? 'var(--accent-green)' : 'var(--accent-amber)' }}>
                    {correct
                      ? t('✓ Benar')
                      : t('✗ Belum tepat. Jawabannya: {answer}', {
                          answer: question.options[question.answer][language],
                        })}
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">{question.explanation[language]}</p>
                </div>
              )}
            </fieldset>
          )
        })}

        {!submitted ? (
          <button type="submit" disabled={!complete} className="eco-btn-primary w-full py-3 text-sm disabled:opacity-50">
            {complete ? t('Periksa Jawaban') : t('Jawab semua pertanyaan dulu')}
          </button>
        ) : (
          <div className="modal-pop eco-card p-5 text-center" role="status">
            <p data-testid="quiz-score" className="text-lg font-bold text-foreground">
              {t('Skor: {score} dari {total}', {
                score: scoreQuiz(lesson, answers as number[]),
                total: lesson.questions.length,
              })}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {quizSave === 'saving' || quizSave === null ? t('Menyimpan...') : t(SAVE_MESSAGES[quizSave])}
            </p>
            <div className="mt-3 flex justify-center gap-2">
              {quizSave === 'error' && (
                <button type="button" onClick={() => void send(attemptId)} className="eco-btn-primary px-4 py-2 text-xs">
                  {t('Simpan lagi')}
                </button>
              )}
              <button type="button" onClick={retake} className="eco-btn-secondary px-4 py-2 text-xs">
                {t('Kerjakan lagi')}
              </button>
            </div>
          </div>
        )}
      </form>

      <form onSubmit={handleReflection} className="eco-card mt-4 p-5">
        <label htmlFor="reflection" className="block text-sm font-semibold text-foreground">
          {lesson.reflection[language]}
        </label>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t('Gurumu di kelas bisa membaca tulisan ini. Jangan tulis nama, alamat, atau nomor telepon.')}
        </p>
        <textarea
          id="reflection"
          value={reflection}
          maxLength={1000}
          rows={4}
          onChange={(event) => {
            setReflection(event.target.value)
            setReflectionSave(null)
          }}
          className="mt-3 w-full rounded-xl border border-[var(--border-card)] bg-[var(--surface-muted)] p-3 text-base text-foreground"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p role="status" className="text-xs text-[var(--text-muted)]">
            {reflectionSave === null
              ? ''
              : reflectionSave === 'saving'
                ? t('Menyimpan...')
                : t(SAVE_MESSAGES[reflectionSave])}
          </p>
          <button
            type="submit"
            disabled={!reflection.trim() || reflectionSave === 'saving'}
            className="eco-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            {t('Simpan refleksi')}
          </button>
        </div>
      </form>
    </>
  )
}
