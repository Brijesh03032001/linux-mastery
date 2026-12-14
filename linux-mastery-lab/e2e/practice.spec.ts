import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('flashcards: flip and grade a card', async ({ page }) => {
  await page.goto('/practice/flashcards')
  await page.getByRole('button', { name: /^Review \d+ cards?/ }).click()
  await page.getByRole('button', { name: /Show answer/ }).click()
  await page
    .getByRole('group', { name: 'How well did you know it?' })
    .getByRole('button', { name: /Good/ })
    .click()
  await expect(page.getByText(/2 of \d+|1 reviewed|Card 2/).first()).toBeVisible()
})

test('quiz: answering shows immediate feedback', async ({ page }) => {
  await page.goto('/practice/quiz')
  await page.getByRole('button', { name: /Start a quiz/ }).click()
  const options = page
    .getByRole('list')
    .filter({ has: page.getByRole('button') })
    .last()
    .getByRole('button')
  await expect(options.first()).toBeVisible()
  await options.first().click()
  await expect(page.getByText(/Correct|Not quite|The answer/i).first()).toBeVisible()
})

test('full-run mock: a question appears with its time budget', async ({ page }) => {
  await page.goto('/practice/mock/full-run')
  await page.getByRole('button', { name: /Start the run/ }).click()
  await expect(page.getByText(/how your journey with Linux started/i).first()).toBeVisible()
})

for (const path of [
  '/practice',
  '/practice/flashcards',
  '/practice/quiz',
  '/practice/mock/full-run',
  '/practice/mock/rapid-fire',
  '/practice/mock/follow-up-drill',
  '/dashboard',
  '/notes',
]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`no serious accessibility violations on ${path} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        r.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`),
      ).toEqual([])
    })
  }
}
