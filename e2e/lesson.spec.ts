import { expect, test, type Page } from '@playwright/test'
import { completeLevelOne, openLevelOne } from './support/mission'
import { mockSupabase, signIn } from './support/supabase'

async function answerAll(page: Page, choices: number[]) {
  for (const [index, choice] of choices.entries()) {
    await page.getByTestId(`question-${index}`).getByRole('radio').nth(choice).check()
  }
  await page.getByRole('button', { name: 'Periksa Jawaban' }).click()
}

test('guest goes from a finished mission to the quiz and sees explanations', async ({ page }) => {
  await openLevelOne(page)
  await completeLevelOne(page)
  await page.getByRole('link', { name: '📝 Kuis dan refleksi' }).click()

  await expect(page).toHaveURL(/\/learn\/west-java\/1$/)
  await expect(page.getByRole('button', { name: 'Jawab semua pertanyaan dulu' })).toBeDisabled()
  // Right, right, wrong.
  await answerAll(page, [1, 2, 1])

  await expect(page.getByTestId('quiz-score')).toHaveText('Skor: 2 dari 3')
  await expect(page.getByTestId('question-2')).toContainText('Belum tepat')
  await expect(page.getByText('Kamu bermain sebagai tamu, jadi ini tidak disimpan.')).toBeVisible()
})

test('signed-in quiz answers and reflection are sent to the server', async ({ page }) => {
  const supabase = await mockSupabase(page)
  await signIn(page)
  await page.goto('/learn/west-java/1')

  await answerAll(page, [1, 2, 0])
  await expect(page.getByTestId('quiz-score')).toHaveText('Skor: 3 dari 3')

  await page.getByRole('textbox').fill('  Saya membawa botol minum sendiri.  ')
  await page.getByRole('button', { name: 'Simpan refleksi' }).click()

  await expect.poll(() => supabase.lessonRequests.length).toBe(2)
  expect(supabase.lessonRequests[0]).toMatchObject({
    p_region_id: 'west-java',
    p_level: 1,
    p_answers: [1, 2, 0],
  })
  expect(supabase.lessonRequests[1]).toMatchObject({
    p_body: 'Saya membawa botol minum sendiri.',
  })
})

test('a mission without a lesson has no quiz page', async ({ page }) => {
  const response = await page.goto('/learn/west-java/9')
  expect(response?.status()).toBe(404)
})

test('an action shows what changed and why', async ({ page }) => {
  await openLevelOne(page)
  await page.getByTestId('action-clean_waste').click()

  const effect = page.getByTestId('action-effect')
  await expect(effect).toContainText('Polusi 78% → 63%')
  await expect(effect).toContainText('Sampah diangkat')
})
