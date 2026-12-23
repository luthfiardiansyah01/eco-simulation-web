import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DeleteAccount from '@/components/auth/DeleteAccount'
import PreferencesProvider from '@/components/settings/PreferencesProvider'

const supabase = {
  auth: { getUser: vi.fn(), signOut: vi.fn() },
  rpc: vi.fn(),
}
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => supabase }))

const renderIt = () =>
  render(
    <PreferencesProvider>
      <DeleteAccount />
    </PreferencesProvider>
  )

async function confirm() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Hapus akun saya' }))
  const submit = screen.getByRole('button', { name: 'Hapus permanen' })
  expect(submit).toBeDisabled()
  await user.type(screen.getByRole('textbox'), 'hapus')
  await user.click(submit)
}

describe('DeleteAccount', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-key')
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    supabase.auth.signOut.mockResolvedValue({ error: null })
    supabase.rpc.mockResolvedValue({ error: null })
  })
  afterEach(() => vi.unstubAllEnvs())

  it('is hidden for guests', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null } })
    renderIt()
    await waitFor(() => expect(supabase.auth.getUser).toHaveBeenCalled())
    expect(screen.queryByText('Hapus akun')).not.toBeInTheDocument()
  })

  it('deletes the account after the confirmation word is typed', async () => {
    renderIt()
    await confirm()
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
    expect(supabase.rpc).toHaveBeenCalledWith('delete_my_account')
  })

  it('keeps the session and says so when deletion fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    supabase.rpc.mockResolvedValue({ error: { message: 'missing function' } })
    renderIt()
    await confirm()
    expect(await screen.findByRole('alert')).toHaveTextContent('Akun belum terhapus')
    expect(supabase.auth.signOut).not.toHaveBeenCalled()
  })
})
