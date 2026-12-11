import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './apps/web/tests',
  timeout: 60_000,
  webServer: process.env.TEST_BASE_URL ? undefined : {
    command: 'node --import tsx scripts/testing/browser-server.ts',
    url: 'http://localhost:4101/api/v1/health',
    timeout: 120_000,
    reuseExistingServer: false,
  },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://localhost:4101',
    channel: 'msedge',
    headless: true,
    screenshot: 'only-on-failure',
  },
});
