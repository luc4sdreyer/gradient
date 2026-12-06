// Browser checks (`pnpm test:e2e`) and screenshots (`pnpm shots`), against the page served by
// tools/serve.ts. Chromium only: run `pnpm exec playwright install chromium` once.
// GRADIENT_ROOT=dist runs the same checks against the built page (`pnpm test:dist`).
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
    { name: 'checks', testMatch: 'checks.spec.ts' },
    { name: 'shots', testMatch: 'shots.spec.ts' },
  ],
  webServer: {
    command: `node tools/serve.ts --port ${PORT} --root ${process.env.GRADIENT_ROOT ?? '.'}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
