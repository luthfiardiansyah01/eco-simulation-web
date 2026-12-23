// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requireRole } from '@/lib/auth/roles'

const getUser = vi.fn()
const single = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  }),
}))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`)
  },
  notFound: () => {
    throw new Error('not found')
  },
}))

describe('requireRole', () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1', user_metadata: { role: 'teacher' } } } })
    single.mockResolvedValue({ data: { role: 'teacher' }, error: null })
  })

  it('lets the required role through', async () => {
    await expect(requireRole('teacher')).resolves.toEqual({ userId: 'u1', role: 'teacher' })
  })

  it('sends guests to the login page', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    await expect(requireRole('teacher')).rejects.toThrow('redirect /login')
  })

  it('hides the page from other roles, ignoring user metadata', async () => {
    single.mockResolvedValue({ data: { role: 'student' }, error: null })
    await expect(requireRole('teacher')).rejects.toThrow('not found')
  })

  it('fails closed when the role cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    single.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(requireRole('teacher')).rejects.toThrow('not found')
  })
})
