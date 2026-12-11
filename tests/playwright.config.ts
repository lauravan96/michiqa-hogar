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
  globalSetup: './servidor.ts',
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
});
