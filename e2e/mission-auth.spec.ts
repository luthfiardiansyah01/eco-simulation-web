import { expect, test } from '@playwright/test'
import {
  BLOCKS,
  completeLevelOne,
  completeLevelTwo,
  doAt,
  openLevelOne,
  openLevelTwo,
} from './support/mission'
import { mockSupabase, signIn } from './support/supabase'

test('signed-in level 1 win sends the plan to the server', async ({ page }) => {
  const supabase = await mockSupabase(page)

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
  expect(supabase.stageBRequests).toHaveLength(1)
  expect(supabase.stageBRequests[0]).toMatchObject({
    p_difficulty: 'normal',
    p_reason: 'completed',
    p_actions: ['tanam', 'edukasi', 'rain', 'angkut', 'ipal', 'rain'],
  })
})

test('rate-limited level 1 win can be saved again', async ({ page }) => {
  const supabase = await mockSupabase(page, 'rate_limited')

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('save-status')).toContainText('Batas penyelesaian misi tercapai')
  supabase.setRpcScenario('success')
  await page.getByRole('button', { name: /Coba Simpan Lagi/ }).click()

  await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
  expect(supabase.stageBRequests).toHaveLength(2)
})

test('a win that failed to save is not left by accident', async ({ page }) => {
  const supabase = await mockSupabase(page, 'rate_limited')

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)
  await expect(page.getByTestId('save-status')).toContainText('Gagal menyimpan')

  const dialog = page.getByRole('alertdialog', { name: 'Kemenangan belum tersimpan' })
  const stay = page.getByRole('button', { name: 'Tetap di sini' })
  const ways = [
    () => page.getByRole('link', { name: 'Kembali ke Daftar Misi' }).click(),
    () => page.getByRole('link', { name: 'Kuis dan refleksi' }).click(),
    () => page.getByRole('link', { name: 'Kembali ke Pengantar' }).click(),
    () => page.getByRole('button', { name: 'Coba lagi' }).click(),
    () => page.goBack(),
  ]
  for (const leaveBy of ways) {
    await leaveBy()
    await expect(dialog).toBeVisible()
    await stay.click()
    await expect(page.getByTestId('save-status')).toContainText('Gagal menyimpan')
  }

  // Once it is saved there is nothing left to ask about.
  supabase.setRpcScenario('success')
  await page.getByRole('button', { name: /Coba Simpan Lagi/ }).click()
  await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
  await page.getByRole('link', { name: 'Kembali ke Daftar Misi' }).click()
  await expect(page).toHaveURL(/\/mission\/west-java$/)
})

test('a failed save can still be given up on', async ({ page }) => {
  await mockSupabase(page, 'rate_limited')

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)
  await expect(page.getByTestId('save-status')).toContainText('Gagal menyimpan')

  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await page.getByRole('button', { name: 'Keluar tanpa menyimpan' }).click()
  await expect(page.getByRole('button', { name: 'Turunkan hujan' })).toBeVisible()
  await expect(page.getByTestId('result')).toBeHidden()
})

test('leaving level 1 mid-game records an abandoned attempt', async ({ page }) => {
  const supabase = await mockSupabase(page)

  await signIn(page)
  await openLevelOne(page)
  await doAt(page, 'Bantaran sungai', 'Angkut sampah')
  await page.getByRole('link', { name: 'Kembali ke Pengantar' }).click()
  await page.getByRole('button', { name: 'Keluar main' }).click()

  await expect.poll(() => supabase.stageBRequests.length).toBe(1)
  expect(supabase.stageBRequests[0]).toMatchObject({
    p_reason: 'abandoned',
    p_actions: ['angkut'],
  })
})

test('signed-in level 2 win sends the plan to the server', async ({ page }) => {
  const supabase = await mockSupabase(page)

  await signIn(page)
  await openLevelTwo(page)
  const logged = await completeLevelTwo(page)

  await expect(page.getByTestId('save-status')).toContainText('Progres tersimpan')
  const patrol = `patroli${BLOCKS.indexOf(logged) + 1}`
  expect(supabase.stageBRequests).toEqual([
    expect.objectContaining({
      p_difficulty: 'hard',
      p_reason: 'completed',
      p_actions: ['drone', patrol, 'asli', 'musim', patrol, 'usaha', 'musim'],
    }),
  ])
})
