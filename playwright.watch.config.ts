import base from './playwright.config'
import { defineConfig } from '@playwright/test'

// Runs the tests in a visible, slowed-down browser. SLOWMO sets the delay per action in milliseconds.
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    headless: false,
    launchOptions: { ...base.use?.launchOptions, slowMo: Number(process.env.SLOWMO ?? 700) },
  },
})
