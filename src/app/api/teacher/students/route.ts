import { NextResponse, type NextRequest } from 'next/server'
import {
  MAX_STUDENTS_PER_REQUEST,
  STUDENT_EMAIL_DOMAIN,
  isSameOrigin,
  parseAliases,
} from '@/lib/students/accounts'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const fail = (error: 'invalid' | 'forbidden' | 'unavailable', status: number) =>
  NextResponse.json({ error }, { status })

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return fail('forbidden', 403)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const classId = typeof body?.classId === 'string' ? body.classId : ''
  const aliases = Array.isArray(body?.aliases)
    ? parseAliases(body.aliases.filter((a) => typeof a === 'string').join('\n'))
    : []
  if (!classId || aliases.length === 0 || aliases.length > MAX_STUDENTS_PER_REQUEST) {
    return fail('invalid', 400)
  }

  // Who is asking is checked with their own session, under row level security.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return fail('forbidden', 401)
  const { data: owned } = await supabase
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('teacher_id', user.id)
    .maybeSingle()
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (!owned || profile?.role !== 'teacher') return fail('forbidden', 403)

  const admin = createAdminClient()
  if (!admin) return fail('unavailable', 503)

  const students: { alias: string; number: number; pin: string }[] = []
  for (const alias of aliases) {
    const created = await admin.auth.admin.createUser({
      email: `s-${crypto.randomUUID()}@${STUDENT_EMAIL_DOMAIN}`,
      email_confirm: true,
    })
    const id = created.data.user?.id
    if (!id) {
      console.error('Could not create a student account', created.error?.message)
      break
    }

    const { data, error } = await admin.rpc('register_student', {
      p_teacher_id: user.id,
      p_class_id: classId,
      p_student_id: id,
      p_alias: alias,
    })
    if (error) {
      console.error('register_student failed', error.message)
      await admin.auth.admin.deleteUser(id)
      break
    }
    students.push({ alias, ...(data as { number: number; pin: string }) })
  }

  if (students.length === 0) return fail('unavailable', 503)
  // Fewer than asked for means the class is full or something failed midway.
  return NextResponse.json({ students, requested: aliases.length })
}
