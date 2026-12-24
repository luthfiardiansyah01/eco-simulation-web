import { createClient } from '@supabase/supabase-js'

/**
 * A client with full database access. Use only in route handlers, after
 * checking who is asking. Returns `null` when the server has no key.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
