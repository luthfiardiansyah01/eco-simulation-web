import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import TeacherClasses, { type TeacherClass } from '@/components/teacher/TeacherClasses'
import { createClient } from '@/lib/supabase/client'

const rpc = vi.fn()

const classes: TeacherClass[] = [{
  id: 'class-1',
  name: '7A',
  code: 'ABCDEF1234',
  students: [
    { id: 's1', number: 1, alias: 'Ani', username: 'Peneliti-1111' },
    { id: 's2', number: null, alias: null, username: 'Peneliti-2222' },
  ],
}]

beforeEach(() => {
  vi.mocked(createClient).mockReturnValue({ rpc } as never)
  rpc.mockReset().mockResolvedValue({ data: '654321', error: null })
})

afterEach(() => vi.unstubAllGlobals())

describe('TeacherClasses', () => {
  it('shows new PINs once, after creating accounts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      students: [{ alias: 'Budi', number: 2, pin: '123456' }],
    })))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<TeacherClasses classes={classes} />)

    await user.type(screen.getByLabelText('Tambah siswa'), 'Budi')
    await user.click(screen.getByRole('button', { name: 'Buat akun siswa' }))

    expect(await screen.findByTestId('new-pins')).toHaveTextContent('123456')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ classId: 'class-1', aliases: ['Budi'] })
  })

  it('resets a PIN only for accounts the teacher issued', async () => {
    const user = userEvent.setup()
    render(<TeacherClasses classes={classes} />)

    const buttons = screen.getAllByRole('button', { name: 'PIN baru' })
    expect(buttons).toHaveLength(1)
    await user.click(buttons[0])

    expect(rpc).toHaveBeenCalledWith('reset_student_pin', { p_student_id: 's1' })
    expect(await screen.findByTestId('new-pins')).toHaveTextContent('654321')
  })

  it('asks before deleting, and only removes self-registered students from the class', async () => {
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
    vi.stubGlobal('confirm', confirm)
    const user = userEvent.setup()
    render(<TeacherClasses classes={classes} />)

    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    expect(rpc).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    await user.click(screen.getByRole('button', { name: 'Keluarkan' }))

    await waitFor(() => expect(rpc.mock.calls).toEqual([
      ['delete_student', { p_student_id: 's1' }],
      ['remove_class_member', { p_class_id: 'class-1', p_student_id: 's2' }],
    ]))
  })
})
