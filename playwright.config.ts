import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const PORT = 4179
const systemChromium = '/usr/bin/chromium'

export default defineConfig({
  testDir: 'e2e',
  // Not *.test.ts or *.spec.ts, which Vitest would pick up.
  testMatch: '*.e2e.ts',
  forbidOnly: !!process.env.CI,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    // A service worker would answer requests before the tests can block them. The offline test allows it.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: existsSync(systemChromium) ? systemChromium : undefined },
  },
  webServer: {
    command: `bun run build && bunx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
  },
})
