import { expect, test } from '@playwright/test'
import manifest from '../src/generated/manifest.json' with { type: 'json' }

test('every one of the 34 lessons renders with its three tabs', async ({ page }) => {
  test.setTimeout(120_000)
  expect(manifest.lessons).toHaveLength(34)
  for (const l of manifest.lessons) {
    await page.goto(`/learn/${l.module}/${l.slug}`)
    await expect(page.getByRole('heading', { level: 1 }), l.id).toHaveText(l.title)
    await expect(page.getByRole('tab', { name: /Lesson/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Interview answer/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Cheat sheet/ })).toBeVisible()
  }
})

test('tabs switch views and keep the tab in the URL', async ({ page }) => {
  await page.goto('/learn/memory-and-cpu/virtual-memory-and-swap')
  await page.getByRole('tab', { name: /Interview answer/ }).click()
  await expect(page).toHaveURL(/tab=interview/)
  await expect(page.getByText('Rehearse the answer')).toBeVisible()
  await page.getByRole('radio', { name: /Narrated/ }).click()
  await expect(page.getByText(/Restate and name/)).toBeVisible()
  await page.getByRole('tab', { name: /Cheat sheet/ }).click()
  await expect(page).toHaveURL(/tab=cheatsheet/)
  await expect(page.getByRole('heading', { name: 'The answer in one line' })).toBeVisible()
})

test('self-test cards flip and diagrams open in a zoom viewer', async ({ page }) => {
  await page.goto('/learn/memory-and-cpu/virtual-memory-and-swap')
  const card = page.getByRole('button', { name: /answer: 1\. What OS feature lets a 300 GB program run/ })
  await card.scrollIntoViewIfNeeded()
  await expect(card).toHaveAttribute('aria-expanded', 'false')
  await card.click()
  await expect(card).toHaveAttribute('aria-expanded', 'true')
  await page
    .getByRole('button', { name: /Enlarge diagram/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Zoom in' }).click()
  await expect(dialog.getByText('120%')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('marking a lesson complete persists across reloads', async ({ page }) => {
  await page.goto('/learn/linux-foundations/kernel-vs-shell')
  await page.getByRole('button', { name: 'Mark complete' }).first().click()
  await expect(page.getByRole('button', { name: 'Completed' }).first()).toBeVisible()
  await page.waitForTimeout(500)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Completed' }).first()).toBeVisible()
})

test('command palette searches the full text', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('ControlOrMeta+k')
  const input = page.getByPlaceholder(/Search lessons/)
  await expect(input).toBeVisible()
  await input.fill('daemon-reload')
  await expect(page.getByRole('option').first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).not.toHaveURL(/\/$/)
})

test('theme toggle switches between ink and paper', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: /Theme:/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('reduced motion shows the terminal fully typed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText('hello', { exact: true })).toBeVisible()
})
