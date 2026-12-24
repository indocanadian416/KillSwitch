import { defineConfig, devices } from '@playwright/test';

// PW_CHROMIUM / PW_FIREFOX let a machine that cannot download browsers use ones it already has.
const exe = (name) => (process.env[name] ? { launchOptions: { executablePath: process.env[name] } } : {});
const only = (process.env.PW_BROWSERS || 'chromium,firefox,webkit').split(',');
const all = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'], ...exe('PW_CHROMIUM') } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'], ...exe('PW_FIREFOX') } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
];
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 2,
  expect: { timeout: 10000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // Service workers are blocked so network stubs always apply; the offline test turns them back on.
  use: { baseURL: 'http://127.0.0.1:4173/KillSwitch/', trace: 'on-first-retry', serviceWorkers: 'block' },
  webServer: { command: 'node scripts/serve.mjs 4173', url: 'http://127.0.0.1:4173/KillSwitch/', reuseExistingServer: !process.env.CI },
  projects: all.filter((p) => only.includes(p.name)),
});
