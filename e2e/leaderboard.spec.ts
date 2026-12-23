import { expect, test } from '@playwright/test'
import { mockSupabase } from './support/supabase'

test('the public ranking is closed and never requested', async ({ page }) => {
  const supabase = await mockSupabase(page, {
    leaderboard: [
      {
        rank: 1,
        username: 'Ranger One',
        total_points: 1250,
        missions_completed: 5,
        achievements_count: 3,
        regions_count: 2,
        is_current_user: false,
      },
    ],
  })
  await page.goto('/leaderboard')

  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  await expect(page.getByText(/Peringkat publik ditutup/)).toBeVisible()
  await expect(page.getByText('Ranger One')).not.toBeVisible()
  expect(supabase.leaderboardRequests).toBe(0)
})
