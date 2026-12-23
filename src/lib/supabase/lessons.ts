import { createClient } from './client'

/**
 * `guest`: nothing is stored. `unavailable`: the database has not been
 * migrated yet. `error`: worth trying again.
 */
export type LessonSave = 'saved' | 'guest' | 'unavailable' | 'error'

async function save(name: string, args: Record<string, unknown>): Promise<LessonSave> {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return 'guest'

    const { error } = await supabase.rpc(name, args)
    if (!error) return 'saved'

    console.warn(`${name} failed`, error.message)
    return error.code === 'PGRST202' ? 'unavailable' : 'error'
  } catch (error) {
    console.warn(`${name} failed`, error)
    return 'error'
  }
}

export function submitQuiz(
  attemptId: string,
  regionId: string,
  level: number,
  answers: number[]
): Promise<LessonSave> {
  return save('submit_quiz', {
    p_attempt_id: attemptId,
    p_region_id: regionId,
    p_level: level,
    p_answers: answers,
  })
}

export function saveReflection(
  regionId: string,
  level: number,
  body: string
): Promise<LessonSave> {
  return save('save_reflection', { p_region_id: regionId, p_level: level, p_body: body })
}
