import { expect } from '@playwright/test';
import { test } from '../fixtures.ts';

test('carga el inicio y consulta la salud de la API', async ({ page, request }) => {
  const inicio = await page.goto('/');
  expect(inicio?.status()).toBe(200);
  await expect(page).toHaveTitle('Michi Hogar Ibagué');

  const salud = await request.get('/api/salud');
  expect(salud.status()).toBe(200);
  expect(await salud.json()).toEqual({ estado: 'ok' });
});
