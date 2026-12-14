import { defineConfig } from '@playwright/test';

const port = 4173;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;
const adminPassword = process.env.ADMIN_PASSWORD ?? 'playwright-smoke';

export default defineConfig({
  use: { baseURL, channel: process.env.CI ? undefined : 'chrome' },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `pnpm exec vite dev --port ${port} --bypass-lock`,
        port,
        reuseExistingServer: false,
        env: { ...process.env, ADMIN_PASSWORD: adminPassword }
      },
  testMatch: '**/*.e2e.{ts,js}'
});
