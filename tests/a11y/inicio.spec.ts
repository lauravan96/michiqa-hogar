import { expect } from '@playwright/test';
import { PaginaInicio } from '../e2e/paginas/PaginaInicio.ts';
import { test } from '../fixtures.ts';
import { analizarAccesibilidad } from './axe.ts';

test('A11Y-01 · Inicio sin violaciones serias ni críticas', async ({ page }, info) => {
  const inicio = new PaginaInicio(page);
  await inicio.abrir();
  await expect(inicio.titulo).toBeVisible();
  expect(await analizarAccesibilidad(page, info)).toEqual([]);
});
