import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:5173';
const raiz = new URL('..', import.meta.url);

export default defineConfig({
  forbidOnly: !!process.env.CI,
  workers: 1,
  outputDir: fileURLToPath(new URL('test-results', raiz)),
  reporter: [
    ['list'],
    ['html', { outputFolder: fileURLToPath(new URL('playwright-report', raiz)), open: 'never' }],
  ],
  use: { baseURL },
  globalSetup: './servidor.ts',
  projects: [
    { name: 'escritorio', testDir: './e2e', use: { ...devices['Desktop Chrome'] } },
    { name: 'movil', testDir: './e2e', use: { ...devices['Pixel 7'] } },
    { name: 'api', testDir: './api' },
  ],
});
