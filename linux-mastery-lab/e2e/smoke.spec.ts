import { expect, test } from '@playwright/test'

test('home renders the hero, the path and the simulated terminal', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Learn Linux properly')
  await expect(page.getByText('Simulated').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your first steps' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Quick launch' })).toBeVisible()
  expect(errors).toEqual([])
})

test('deep links load directly (static route pages)', async ({ page }) => {
  await page.goto('/learn/systemd-and-services/stop-disable-mask')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/stop.*disable.*mask/i)
})
