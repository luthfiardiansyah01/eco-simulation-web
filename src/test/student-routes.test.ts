// @vitest-environment node
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/supabase/route', () => ({ createRouteClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

import { POST as login } from '@/app/api/student/login/route'
import { POST as createStudents } from '@/app/api/teacher/students/route'
import { createAdminClient } from '@/lib/supabase/admin'
import { createRouteClient } from '@/lib/supabase/route'
import { createClient } from '@/lib/supabase/server'
import { parseAliases } from '@/lib/students/accounts'

const request = (body: unknown, origin = 'http://vrass.test') =>
  new NextRequest('http://vrass.test/api', {
    method: 'POST',
    headers: { origin, host: 'vrass.test', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

const verifyOtp = vi.fn()
const admin = {
  rpc: vi.fn(),
  auth: {
    admin: {
      getUserById: vi.fn(),
      generateLink: vi.fn(),
      createUser: vi.fn(),
      deleteUser: vi.fn(),
    },
  },
}

/** The teacher's own session: what row level security would let them read. */
function teacherSession(user: string | null, owns: boolean, role = 'teacher') {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: user ? { id: user } : null } }) },
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({
          data: table === 'classes' ? (owns ? { id: 'class-1' } : null) : { role },
        }),
      }
      return chain
    },
  } as never)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(createAdminClient).mockReturnValue(admin as never)
  vi.mocked(createRouteClient).mockReturnValue({ auth: { verifyOtp } } as never)
  verifyOtp.mockResolvedValue({ error: null })
  admin.rpc.mockResolvedValue({ data: { status: 'ok', student_id: 'student-1' }, error: null })
  admin.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: 's@students.vrass.invalid' } } })
  admin.auth.admin.generateLink.mockResolvedValue({ data: { properties: { hashed_token: 'hash' } } })
})

const credentials = { code: 'ABCDEF1234', number: 1, pin: '123456' }

describe('student sign-in route', () => {
  it('signs in with a one-time token after the PIN check', async () => {
    const response = await login(request(credentials))
    expect(response.status).toBe(200)
    expect(admin.rpc).toHaveBeenCalledWith('verify_student_pin', {
      p_code: 'ABCDEF1234', p_number: 1, p_pin: '123456',
    })
    expect(verifyOtp).toHaveBeenCalledWith({ type: 'email', token_hash: 'hash' })
  })

  it.each([
    ['invalid', 401],
    ['locked', 429],
  ])('creates no session when the check says %s', async (status, http) => {
    admin.rpc.mockResolvedValue({ data: { status }, error: null })
    const response = await login(request(credentials))
    expect(response.status).toBe(http)
    expect(admin.auth.admin.generateLink).not.toHaveBeenCalled()
  })

  it('rejects other sites and malformed input before touching the database', async () => {
    expect((await login(request(credentials, 'http://evil.test'))).status).toBe(403)
    for (const bad of [{ ...credentials, pin: '12345' }, { ...credentials, number: 1.5 }, null]) {
      expect((await login(request(bad))).status).toBe(400)
    }
    expect(admin.rpc).not.toHaveBeenCalled()
  })

  it('reports unavailable without a server key', async () => {
    vi.mocked(createAdminClient).mockReturnValue(null)
    expect((await login(request(credentials))).status).toBe(503)
  })
})

describe('create students route', () => {
  const body = { classId: 'class-1', aliases: ['Ani', '  ', 'Budi'] }

  beforeEach(() => {
    let n = 0
    admin.auth.admin.createUser.mockImplementation(async () => ({ data: { user: { id: `u${++n}` } } }))
    admin.rpc.mockImplementation(async (_name, args) => ({
      data: { number: args.p_student_id === 'u1' ? 1 : 2, pin: '000001' }, error: null,
    }))
  })

  it.each([
    ['a guest', null, false, 'student', 401],
    ['someone else’s class', 'u', false, 'teacher', 403],
    ['a demoted teacher', 'u', true, 'student', 403],
  ])('refuses %s without creating anything', async (_case, user, owns, role, status) => {
    teacherSession(user, owns, role)
    expect((await createStudents(request(body))).status).toBe(status)
    expect(admin.auth.admin.createUser).not.toHaveBeenCalled()
  })

  it('creates accounts without a real address or password', async () => {
    teacherSession('teacher-1', true)
    const response = await createStudents(request(body))
    expect((await response.json()).students).toEqual([
      { alias: 'Ani', number: 1, pin: '000001' },
      { alias: 'Budi', number: 2, pin: '000001' },
    ])
    const [account] = admin.auth.admin.createUser.mock.calls[0]
    expect(account.email).toMatch(/^s-.+@students\.vrass\.invalid$/)
    expect(account).not.toHaveProperty('password')
  })

  it('removes the half-made account when registration fails', async () => {
    teacherSession('teacher-1', true)
    admin.rpc.mockResolvedValue({ data: null, error: { message: 'class is full' } })
    expect((await createStudents(request(body))).status).toBe(503)
    expect(admin.auth.admin.deleteUser).toHaveBeenCalledWith('u1')
    expect(admin.auth.admin.createUser).toHaveBeenCalledTimes(1)
  })

  it('reads one alias per line', () => {
    expect(parseAliases(' Ani \r\n\n 12 \n' + 'x'.repeat(50))).toEqual(['Ani', '12', 'x'.repeat(40)])
  })
})
