import { NextResponse, type NextRequest } from 'next/server'
import { isSameOrigin } from '@/lib/students/accounts'
import { createAdminClient } from '@/lib/supabase/admin'
import { createRouteClient } from '@/lib/supabase/route'

export const dynamic = 'force-dynamic'

const fail = (error: 'invalid' | 'locked' | 'unavailable', status: number) =>
  NextResponse.json({ error }, { status })

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return fail('invalid', 403)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const code = typeof body?.code === 'string' ? body.code.trim() : ''
  const pin = typeof body?.pin === 'string' ? body.pin : ''
  const number = Number(body?.number)
  if (!/^[0-9a-z]{4,20}$/i.test(code) || !/^\d{6}$/.test(pin)
      || !Number.isInteger(number) || number < 1 || number > 1000) {
    return fail('invalid', 400)
  }

  const admin = createAdminClient()
  if (!admin) return fail('unavailable', 503)

  const { data, error } = await admin.rpc('verify_student_pin', {
    p_code: code,
    p_number: number,
    p_pin: pin,
  })
  if (error) {
    console.error('verify_student_pin failed', error.message)
    return fail('unavailable', 503)
  }
  const result = data as { status: string; student_id?: string }
  if (result.status === 'locked') return fail('locked', 429)
  if (result.status !== 'ok' || !result.student_id) return fail('invalid', 401)

  // A one-time token signs the account in without any password.
  const user = await admin.auth.admin.getUserById(result.student_id)
  const email = user.data.user?.email
  const link = email
    ? await admin.auth.admin.generateLink({ type: 'magiclink', email })
    : null
  const tokenHash = link?.data.properties?.hashed_token
  if (!tokenHash) {
    console.error('Could not create a student session', user.error ?? link?.error)
    return fail('unavailable', 503)
  }

  const response = NextResponse.json({ ok: true })
  const { error: otpError } = await createRouteClient(request, response)
    .auth.verifyOtp({ type: 'email', token_hash: tokenHash })
  if (otpError) {
    console.error('Student sign-in failed', otpError.message)
    return fail('unavailable', 503)
  }
  return response
}
