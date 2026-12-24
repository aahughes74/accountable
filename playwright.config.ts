import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  outputDir: 'test-results',
  workers: 2,
  // CI also writes an HTML report, which the workflow uploads when a run fails
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { channel: 'chrome', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  projects: [
    { name: 'e2e', testIgnore: 'volume.spec.ts', fullyParallel: true },
    { name: 'volume', testMatch: 'volume.spec.ts', workers: 1 },
  ],
})
