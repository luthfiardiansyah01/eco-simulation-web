import { createClient } from './server'

/** The signed-in player's saved reflection, or an empty string. */
export async function getReflection(regionId: string, level: number): Promise<string> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return ''

    // Filtered by user: a teacher may also read their students' rows.
    const { data } = await supabase
      .from('reflections')
      .select('body')
      .eq('user_id', user.id)
      .eq('region_id', regionId)
      .eq('level', level)
      .maybeSingle()

    return (data as { body?: string } | null)?.body ?? ''
  } catch {
    return ''
  }
}
