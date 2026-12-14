import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function typeInTerminal(page: Page, lines: string[]) {
  await page.locator('.xterm').click()
  for (const line of lines) {
    await page.keyboard.type(line)
    await page.keyboard.press('Enter')
    // Let the worker answer before the next line.
    await page.waitForTimeout(150)
  }
}

test('the catalogue lists 12 starter and 6 incident labs', async ({ page }) => {
  await page.goto('/labs')
  await expect(page.getByText(/0 of 18 complete/)).toBeVisible()
  await expect(page.locator('a[href^="/labs/"]')).toHaveCount(18)
})

test('a starter lab is solved by typing in the simulated shell, and progress is saved', async ({ page }) => {
  await page.goto('/labs/make-fo-sh-run')
  await expect(page.getByText('Simulated shell').first()).toBeVisible()
  await expect(page.locator('.xterm-rows')).toContainText('learner@lab')
  // A wrong move first: making it world-writable must not pass.
  await typeInTerminal(page, ['./fo.sh', 'chmod 777 fo.sh'])
  await expect(page.locator('[role=log]')).toContainText('bash: ./fo.sh: Permission denied')
  await expect(page.getByText('Lab complete')).toHaveCount(0)
  await typeInTerminal(page, ['chmod 755 fo.sh', './fo.sh'])
  await expect(page.getByText('Lab complete', { exact: true })).toBeVisible()
  await page.goto('/labs')
  await expect(page.getByText(/1 of 18 complete/)).toBeVisible()
})

test('text typed as one insertion with a line break runs (phone keyboards, dictation, IMEs)', async ({
  page,
}) => {
  await page.goto('/labs/make-fo-sh-run')
  await expect(page.locator('.xterm-rows')).toContainText('learner@lab')
  await page.locator('.xterm').click()
  await page.keyboard.insertText('ls -l fo.sh\n')
  await expect(page.locator('[role=log]')).toContainText('-rw-r--r--')
})

test('hints unlock one level at a time', async ({ page }) => {
  await page.goto('/labs/disk-full')
  await page.getByRole('button', { name: /Show hint 1 of 3/ }).click()
  await expect(page.getByRole('button', { name: /Show hint 2 of 3/ })).toBeVisible()
})

test('an incident lab is solved through its solution walkthrough', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/labs/incident-script-permission-denied')
  await expect(page.locator('.xterm-rows')).toContainText('@')
  await page.getByRole('button', { name: 'Show solution' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Show solution' }).click()
  const steps = page.getByRole('button', { name: /Run step \d+ in the terminal/ })
  const n = await steps.count()
  expect(n).toBeGreaterThan(3)
  for (let i = 0; i < n; i++) {
    await steps.nth(i).click()
    await page.waitForTimeout(250)
  }
  await expect(page.getByText('Lab complete', { exact: true })).toBeVisible()
})

for (const path of ['/labs', '/labs/make-fo-sh-run']) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(
      r.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`),
    ).toEqual([])
  })
}
