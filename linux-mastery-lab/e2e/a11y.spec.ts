import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const PAGES = [
  '/',
  '/learn',
  '/learn/memory-and-cpu/virtual-memory-and-swap',
  '/learn/memory-and-cpu/virtual-memory-and-swap?tab=interview',
  '/guides',
  '/simulators',
  '/simulators/page-replacement',
  '/about',
]

for (const theme of ['dark', 'light'] as const) {
  for (const path of PAGES) {
    test(`no WCAG A/AA violations on ${path} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(
        serious.map(
          (v) =>
            `${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(' | ')}`,
        ),
      ).toEqual([])
    })
  }
}
