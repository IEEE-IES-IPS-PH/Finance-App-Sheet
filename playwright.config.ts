import { defineConfig, devices } from '@playwright/test'

// End-to-end tests run against their own throwaway local D1 database (.wrangler/e2e),
// so your normal dev data is never touched. See README → "End-to-end tests".
const PORT = 8788
const slowMo = Number(process.env.SLOWMO ?? 0)

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1, // the specs share one database and run in file order
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1366, height: 900 },
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.VIDEO ? 'on' : 'off',
    launchOptions: {
      slowMo, // e.g. SLOWMO=600 to watch each click and keystroke
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    },
  },
  projects: [
    { name: 'e2e', testIgnore: /manual-screenshots/ },
    { name: 'manual', testMatch: /manual-screenshots/ },
  ],
  webServer: {
    command: 'node e2e/start-server.mjs',
    url: `http://127.0.0.1:${PORT}/api/setup/status`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
