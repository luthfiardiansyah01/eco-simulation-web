import { expect, test } from '@playwright/test'
import { completeLevelOne, openLevelOne } from './support/mission'
import { mockSupabase, signIn } from './support/supabase'

test('signed-in completion saves all final metrics', async ({ page }) => {
  const supabase = await mockSupabase(page)

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('mission-complete')).toBeVisible()
  await expect(page.getByText('✓ Progress tersimpan!')).toBeVisible()
  await expect(page.getByTestId('save-error')).toBeHidden()

  expect(supabase.rpcRequests).toHaveLength(1)
  expect(supabase.rpcRequests[0]).toMatchObject({
    p_region_id: 'west-java',
    p_level: 1,
    p_difficulty: 'normal',
    p_reason: 'completed',
  })
  // 12 cleanups, 2 filters and 27 trees, in the order they were played.
  expect(supabase.rpcRequests[0].p_actions).toEqual([
    ...Array(12).fill('clean_waste'),
    ...Array(2).fill('build_filter'),
    ...Array(27).fill('plant_tree'),
  ])
  expect(supabase.incompleteAttempts).toHaveLength(0)
})

test('rate-limited completion shows retry/reset and retries successfully', async ({ page }) => {
  const supabase = await mockSupabase(page, 'rate_limited')

  await signIn(page)
  await openLevelOne(page)
  await completeLevelOne(page)

  await expect(page.getByTestId('mission-complete')).toBeVisible()
  await expect(page.getByTestId('save-error')).toContainText(
    'Batas penyelesaian misi tercapai'
  )
  await expect(page.getByRole('button', { name: /Coba Simpan Lagi/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Reset Misi/ })).toBeVisible()
  expect(supabase.rpcRequests).toHaveLength(1)

  supabase.setRpcScenario('success')
  await page.getByRole('button', { name: /Coba Simpan Lagi/ }).click()

  await expect(page.getByText('✓ Progress tersimpan!')).toBeVisible()
  await expect(page.getByTestId('save-error')).toBeHidden()
  expect(supabase.rpcRequests).toHaveLength(2)
})

test('leaving mid-mission records an abandoned attempt', async ({ page }) => {
  const supabase = await mockSupabase(page)

  await signIn(page)
  await openLevelOne(page)
  await page.getByTestId('action-clean_waste').click()
  await page.getByRole('link', { name: 'Kembali ke Briefing' }).click()

  await expect.poll(() => supabase.incompleteAttempts.length).toBe(1)
  expect(supabase.incompleteAttempts[0]).toMatchObject({
    p_reason: 'abandoned',
    p_actions: ['clean_waste'],
  })
  expect(supabase.rpcRequests).toHaveLength(0)
})
