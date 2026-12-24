// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { getTeacherClasses } from '@/lib/supabase/teacher-server'

function tables(results: Record<string, { data: unknown; error?: unknown }>) {
  vi.mocked(createClient).mockResolvedValue({
    from: (table: string) => {
      const result = Promise.resolve({ error: null, ...results[table] })
      const chain = Object.assign(result, {
        select: () => chain, eq: () => chain, in: () => chain, order: () => chain,
      })
      return chain
    },
  } as never)
}

const base = {
  classes: { data: [{ id: 'c1', name: '7A' }] },
  class_codes: { data: [{ class_id: 'c1', code: 'ABC' }] },
  class_members: { data: [{ class_id: 'c1', student_id: 's2' }, { class_id: 'c1', student_id: 's1' }] },
  profiles: { data: [{ id: 's1', username: 'Peneliti-1' }, { id: 's2', username: 'Peneliti-2' }] },
  student_accounts: { data: [{ student_id: 's1', class_id: 'c1', number: 1, alias: 'Ani' }] },
}

describe('getTeacherClasses', () => {
  it('lists issued accounts by number, then self-registered students', async () => {
    tables(base)
    expect(await getTeacherClasses('t')).toEqual([{
      id: 'c1', name: '7A', code: 'ABC',
      students: [
        { id: 's1', number: 1, alias: 'Ani', username: 'Peneliti-1' },
        { id: 's2', number: null, alias: null, username: 'Peneliti-2' },
      ],
    }])
  })

  it('still lists classes before the student accounts migration', async () => {
    tables({ ...base, student_accounts: { data: null, error: { message: 'no table' } } })
    const [item] = (await getTeacherClasses('t'))!
    expect(item.students.map((s) => s.number)).toEqual([null, null])
  })

  it('returns null when classes cannot be read', async () => {
    tables({ classes: { data: null, error: { message: 'down' } } })
    expect(await getTeacherClasses('t')).toBeNull()
  })
})
