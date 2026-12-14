import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function simulatorPaths(page: import('@playwright/test').Page) {
  await page.goto('/simulators')
  await page.locator('a[href^="/simulators/"]').first().waitFor()
  const hrefs = await page
    .locator('a[href^="/simulators/"]')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')!))
  return [...new Set(hrefs)]
}

for (const theme of ['light', 'dark'] as const) {
  test(`there are 17 simulators and each one loads, is labelled simulated and is accessible (${theme})`, async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const paths = await simulatorPaths(page)
    expect(paths.length).toBe(17)
    const problems: string[] = []
    for (const p of paths) {
      const errors: string[] = []
      const onError = (e: Error) => errors.push(e.message)
      page.on('pageerror', onError)
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
      await page.goto(p)
      await expect(page.getByRole('heading', { level: 1 }), p).toBeVisible()
      await expect(page.getByText('Simulated').first(), p).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
      for (const v of results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')) {
        for (const n of v.nodes.slice(0, 4)) problems.push(`${p} ${v.id}: ${n.target.join(' ')}`)
      }
      page.off('pageerror', onError)
      for (const e of errors) problems.push(`${p} page error: ${e}`)
    }
    expect(problems).toEqual([])
  })
}

test('the page replacement transport is keyboard operable', async ({ page }) => {
  await page.goto('/simulators/page-replacement')
  await page.getByRole('button', { name: 'Next step' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('slider', { name: 'Step' })).toHaveAttribute('aria-valuenow', '2')
  await page.getByRole('radio', { name: 'FIFO' }).click()
  await expect(page.getByText('Total faults').locator('..')).toContainText('15')
})
