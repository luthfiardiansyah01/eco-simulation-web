import { createClient } from './server'
import type { TeacherClass } from '@/components/teacher/TeacherClasses'
import type { MissionResult } from '@/lib/teacher/results'

type Row = Record<string, string | number | null>

/** The signed-in teacher's classes. Row level security limits what is returned. */
export async function getTeacherClasses(teacherId: string): Promise<TeacherClass[] | null> {
  const supabase = await createClient()
  const { data: classes, error } = await supabase
    .from('classes')
    .select('id, name')
    .eq('teacher_id', teacherId)
    .order('created_at')
  if (error) {
    console.error('Failed to load classes', error.message)
    return null
  }
  const ids = (classes ?? []).map((c) => c.id as string)
  if (ids.length === 0) return []

  const [codes, members, accounts] = await Promise.all([
    supabase.from('class_codes').select('class_id, code').in('class_id', ids),
    supabase.from('class_members').select('class_id, student_id').in('class_id', ids),
    // Absent until the student accounts migration is applied.
    supabase.from('student_accounts').select('student_id, class_id, number, alias').in('class_id', ids),
  ])
  if (codes.error || members.error) return null
  const studentIds = (members.data ?? []).map((m) => m.student_id as string)
  const profiles = studentIds.length
    ? await supabase.from('profiles').select('id, username').in('id', studentIds)
    : { data: [] as Row[] }

  const usernames = new Map((profiles.data ?? []).map((p: Row) => [p.id, p.username as string]))
  const issued = new Map((accounts.data ?? []).map((a: Row) => [`${a.class_id}:${a.student_id}`, a]))

  return (classes ?? []).map((item) => ({
    id: item.id as string,
    name: item.name as string,
    code: (codes.data ?? []).find((c) => c.class_id === item.id)?.code ?? '',
    students: (members.data ?? [])
      .filter((m) => m.class_id === item.id)
      .map((m) => {
        const account = issued.get(`${m.class_id}:${m.student_id}`)
        return {
          id: m.student_id as string,
          number: (account?.number as number | undefined) ?? null,
          alias: (account?.alias as string | undefined) ?? null,
          username: usernames.get(m.student_id) ?? '',
        }
      })
      .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.username.localeCompare(b.username)),
  }))
}

/** `null` when it cannot be read, including before the migration is applied. */
export async function getClassResults(classId: string): Promise<MissionResult[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('class_results', { p_class_id: classId })
  if (error || !Array.isArray(data)) {
    console.error('Failed to load class results', error?.message)
    return null
  }
  return data as MissionResult[]
}
