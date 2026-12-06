// Browser checks (`pnpm test:e2e`) and screenshots (`pnpm shots`), against the page served by
// tools/serve.js. Chromium only: run `pnpm exec playwright install chromium` once.
import { defineConfig, devices } from '@playwright/test';

const PORT = 5199;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    ...devices['Desktop Chrome'],
  },
  projects: [
    { name: 'checks', testMatch: 'checks.spec.js' },
    { name: 'shots', testMatch: 'shots.spec.js' },
  ],
  webServer: {
    command: `node tools/serve.js --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
