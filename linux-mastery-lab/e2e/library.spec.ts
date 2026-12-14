import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import commands from '../src/generated/commands-index.json' with { type: 'json' }

test('the command library lists every command page and filters as you type', async ({ page }) => {
  expect(commands.length).toBeGreaterThanOrEqual(90)
  await page.goto('/commands')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const filter = page.getByPlaceholder(/Filter/)
  await filter.fill('chmod')
  await expect(page.locator('a[href="/commands/chmod"]').first()).toBeVisible()
  await expect(page.locator('a[href="/commands/systemctl"]')).toHaveCount(0)
})

test('every command page renders its title and synopsis', async ({ page }) => {
  test.setTimeout(240_000)
  for (const c of commands) {
    await page.goto(`/commands/${c.name}`)
    await expect(page.getByRole('heading', { level: 1 }), c.name).toHaveText(c.name)
    await expect(page.getByText(c.synopsis, { exact: false }).first(), c.name).toBeVisible()
  }
})

test('"Run in playground" on a command page runs the example in the terminal', async ({ page }) => {
  await page.goto('/commands/grep')
  await page
    .getByRole('link', { name: /Run in playground/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/playground$/)
  await expect(page.locator('[role=log]')).toContainText(/grep/, { timeout: 10_000 })
})

test('the cheat sheets hub opens a command sheet and a topic sheet', async ({ page }) => {
  await page.goto('/cheatsheets')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.goto('/cheatsheets/cmd-working-with-files')
  await expect(page.getByText('cp', { exact: false }).first()).toBeVisible()
  await page.goto('/cheatsheets/topic-memory-and-cpu--virtual-memory-and-swap')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('the playground runs commands typed by the learner', async ({ page }) => {
  await page.goto('/playground')
  await expect(page.locator('.xterm-rows')).toContainText('learner@', { timeout: 10_000 })
  await page.locator('.xterm').click()
  await page.keyboard.type('ls')
  await page.keyboard.press('Enter')
  await expect(page.locator('[role=log]')).toContainText('notes.txt')
})

for (const theme of ['light', 'dark'] as const) {
  for (const path of [
    '/commands',
    '/commands/grep',
    '/cheatsheets',
    '/cheatsheets/cmd-working-with-files',
    '/playground',
  ]) {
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
