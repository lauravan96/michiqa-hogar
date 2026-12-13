import { expect } from '@playwright/test';
import { leerQuiz, responderQuiz } from '../api/fixtures.ts';
import { PaginaQuiz } from '../e2e/paginas/PaginaQuiz.ts';
import { test } from '../fixtures.ts';
import { analizarAccesibilidad } from './axe.ts';

test('A11Y-03 · Quiz con preguntas', async ({ page, request }, info) => {
  const datos = await leerQuiz(request);
  const quiz = new PaginaQuiz(page);
  await quiz.abrir();
  for (const { id } of datos.preguntas) await expect(quiz.pregunta(id)).toBeVisible();
  await expect(quiz.preguntas).toBeVisible();
  expect(await analizarAccesibilidad(page, info)).toEqual([]);
});

test('A11Y-03 · Quiz con el error Sin responder visible', async ({ page, request }, info) => {
  const datos = await leerQuiz(request);
  const [pendiente, ...respondidas] = responderQuiz(datos, 5);
  const quiz = new PaginaQuiz(page);
  await quiz.abrir();
  await quiz.responder(respondidas);
  await quiz.revisar();
  await expect(quiz.sinResponderEnResumen(pendiente.preguntaId)).toHaveText('Sin responder');
  await quiz.enviar();
  await expect(quiz.errorDePregunta(pendiente.preguntaId)).toBeVisible();
  expect(await analizarAccesibilidad(page, info)).toEqual([]);
});

test('A11Y-03 · Quiz con el resultado', async ({ page, request }, info) => {
  const datos = await leerQuiz(request);
  const quiz = new PaginaQuiz(page);
  await quiz.abrir();
  await quiz.responder(responderQuiz(datos, 3));
  await quiz.revisar();
  await quiz.enviar();
  await expect(quiz.resultado).toBeVisible();
  await expect(quiz.estado).toHaveText('Aprobado');
  expect(await analizarAccesibilidad(page, info)).toEqual([]);
});
