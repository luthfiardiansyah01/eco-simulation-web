import { cache } from 'react'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type Role = 'student' | 'teacher' | 'viewer' | 'admin'

/**
 * The signed-in user's role, read from the database. `user_metadata` is never
 * used because users can edit it. Returns `null` for guests.
 */
export const getSession = cache(async (): Promise<{ userId: string; role: Role | null } | null> => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (error) console.error('Failed to read the user role', error)
  return { userId: user.id, role: (data?.role as Role | undefined) ?? null }
})

/**
 * Call at the top of every protected page (not only in a layout, which does not
 * re-run on client navigation). Guests go to the login page; other roles get a
 * 404. Row level security remains the real protection for the data.
 */
export async function requireRole(...allowed: Role[]) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!session.role || !allowed.includes(session.role)) notFound()
  return session
}
