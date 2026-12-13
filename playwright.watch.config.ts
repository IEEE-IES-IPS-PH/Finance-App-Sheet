import base from './playwright.config'
import { defineConfig } from '@playwright/test'

// Same tests, in a visible browser, slowed down so you can follow every click and keystroke.
// Change the pace with SLOWMO (milliseconds per action), e.g. SLOWMO=300.
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    headless: false,
    launchOptions: { ...base.use?.launchOptions, slowMo: Number(process.env.SLOWMO ?? 700) },
  },
})
