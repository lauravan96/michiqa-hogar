import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:5173';
const raiz = new URL('..', import.meta.url);

export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: './e2e',
  outputDir: fileURLToPath(new URL('test-results', raiz)),
  reporter: [
    ['list'],
    ['html', { outputFolder: fileURLToPath(new URL('playwright-report', raiz)), open: 'never' }],
  ],
  use: { baseURL },
  webServer: {
    command: 'node web/dev.ts',
    cwd: fileURLToPath(raiz),
    url: `${baseURL}/api/salud`,
    reuseExistingServer: !process.env.CI,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    stderr: 'pipe',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
});
