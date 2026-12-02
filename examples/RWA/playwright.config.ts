import { defineConfig, devices } from '@playwright/test';

// Browser smoke tests against the production build (`next start`), for what
// the Vitest suite can't reach: cookies, Server Actions, SSR and hydration.
// Run with `pnpm test:e2e`, which builds first through turbo.
const port = 3011;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    url: `http://localhost:${port}/login`,
    // Never reuse: the mock backend is in memory, so a fresh server is a
    // fresh database.
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
