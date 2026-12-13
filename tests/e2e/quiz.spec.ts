import { expect, type Request } from '@playwright/test';
import { preguntas as semilla } from '../../api/src/db/contenido.ts';
import { leerQuiz, responderQuiz } from '../api/fixtures.ts';
import { test } from '../fixtures.ts';
import { conteoIntentos } from '../utils/db.ts';
import { PaginaQuiz } from './paginas/PaginaQuiz.ts';

test('E2E-03 · revisar cinco respuestas, enviar con tres aciertos y ver la retroalimentación', async ({ page, request }) => {
  const datos = await leerQuiz(request);
  const respuestas = responderQuiz(datos, 3);
  const quiz = new PaginaQuiz(page);
  await quiz.abrir();
  await quiz.responder(respuestas);
  await quiz.revisar();

  await expect(quiz.resumen).toBeVisible();
  await expect(quiz.resultado).toHaveCount(0);
  for (const [indice, pregunta] of datos.preguntas.entries()) {
    const elegida = pregunta.opciones.find(({ id }) => id === respuestas[indice].opcionId);
    if (!elegida) throw new Error(`Falta la opción preparada para la pregunta ${pregunta.id}.`);
    await expect(quiz.respuestaEnResumen(pregunta.id, elegida.texto)).toBeVisible();
  }

  const [envio] = await Promise.all([
    page.waitForResponse((respuesta) => respuesta.request().method() === 'POST' && new URL(respuesta.url()).pathname === '/api/intentos'),
    quiz.enviar(),
  ]);
  expect(envio.status()).toBe(201);
  await expect(quiz.resultado).toBeVisible();
  await expect(quiz.puntaje).toHaveText('3 de 5');
  await expect(quiz.estado).toHaveText('Aprobado');

  for (const [indice, pregunta] of datos.preguntas.entries()) {
    const preparada = semilla.find(({ enunciado }) => enunciado === pregunta.enunciado);
    if (!preparada) throw new Error(`Falta la pregunta ${pregunta.id} en la semilla.`);
    const retro = quiz.retroalimentacionDe(pregunta.id);
    await expect(retro).toContainText(indice < 3 ? 'Respuesta correcta.' : 'Respuesta incorrecta.');
    await expect(retro).toContainText(`Opción correcta · ${preparada.opciones[preparada.correcta - 1]}`);
    for (const parrafo of preparada.explicacion.trim().split(/\r?\n(?:[^\S\r\n]*\r?\n)+/)) {
      await expect(quiz.parrafoDeRetroalimentacion(pregunta.id, parrafo)).toBeVisible();
    }
    await expect(retro).toContainText(`Fuente · ${preparada.fuente}`);
  }
});

test('E2E-04 · enviar cuatro respuestas muestra la pendiente, enfoca su primer radio y no crea un intento', async ({ page, request }) => {
  const conteoInicial = conteoIntentos();
  const datos = await leerQuiz(request);
  const [primera, , ...restantes] = responderQuiz(datos, 5);
  const pendiente = datos.preguntas[1];
  const quiz = new PaginaQuiz(page);
  await quiz.abrir();
  await quiz.responder([primera, ...restantes]);
  await quiz.revisar();
  await expect(quiz.sinResponderEnResumen(pendiente.id)).toHaveText('Sin responder');

  const intentos: Request[] = [];
  const registrar = (peticion: Request) => {
    if (peticion.method() === 'POST' && new URL(peticion.url()).pathname === '/api/intentos') intentos.push(peticion);
  };
  page.on('request', registrar);
  try {
    await quiz.enviar();
    await expect(quiz.errorEnvio).toHaveText('Responde todas las preguntas antes de enviar.');
    await expect(quiz.errorDePregunta(pendiente.id)).toBeVisible();
    await expect(quiz.opcion(pendiente.opciones[0].id)).toBeFocused();
    expect(intentos).toHaveLength(0);
    expect(conteoIntentos()).toEqual(conteoInicial);
  } finally {
    page.off('request', registrar);
  }
});
