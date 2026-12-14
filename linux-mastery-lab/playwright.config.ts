import { defineConfig, devices } from '@playwright/test'

// Uses the installed Google Chrome (channel "chrome") so no browser download is needed locally.
// CI sets PW_CHANNEL=chromium to use the Playwright-managed browser instead.
// Run `npm run build` first; the tests run against `vite preview` of dist/.
const PORT = 4291
const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : 'chrome'
// PW_BASE_URL runs the suite against a server that is already up (a dev server or a Vercel preview).
const external = process.env.PW_BASE_URL

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, testMatch: /smoke\.spec\.ts/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `npx vite preview --port ${PORT} --strictPort`,
        port: PORT,
        reuseExistingServer: false,
        timeout: 30_000,
      },
})
