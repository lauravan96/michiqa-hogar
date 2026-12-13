import { expect } from '@playwright/test';
import { preguntaPrueba } from '../data/preguntas.ts';
import { columnasDe, conteoIntentos, respuestasDe } from '../utils/db.ts';
import { test } from '../fixtures.ts';
import { crearPregunta, esperarError, idInexistente, leerQuiz, responderQuiz } from './fixtures.ts';

test('API-01 · el quiz publica cinco preguntas y solo los datos necesarios para responder', async ({ request }) => {
  const quiz = await leerQuiz(request);
  expect(quiz.preguntas).toHaveLength(5);
  expect(new Set(quiz.preguntas.map(({ id }) => id)).size).toBe(5);
  expect(quiz).toEqual({
    disponible: true,
    preguntas: quiz.preguntas.map(({ opciones }) => {
      expect(opciones.length).toBeGreaterThanOrEqual(3);
      expect(opciones.length).toBeLessThanOrEqual(4);
      return {
        id: expect.any(Number),
        enunciado: expect.stringMatching(/\S/),
        opciones: opciones.map(() => ({ id: expect.any(Number), texto: expect.stringMatching(/\S/) })),
      };
    }),
  });
});

for (const aciertos of [2, 3]) {
  test(`API-02 / SQL-01 · ${aciertos} aciertos calculados en el servidor pese a los valores del cliente`, async ({ request }) => {
    const quiz = await leerQuiz(request);
    const respuestas = responderQuiz(quiz, aciertos);
    const antes = conteoIntentos();
    const envio = await request.post('/api/intentos', { data: { respuestas, puntaje: 5 - aciertos, aprobado: aciertos < 3 } });
    expect(envio.status()).toBe(201);
    const resultado = await envio.json();
    expect(resultado).toMatchObject({ intentoId: expect.any(Number), puntaje: aciertos, total: 5, aprobado: aciertos === 3 });
    expect(resultado.retroalimentacion).toHaveLength(5);
    expect(resultado.retroalimentacion).toEqual(expect.arrayContaining(respuestas.map(({ preguntaId, opcionId }, i) =>
      expect.objectContaining({ preguntaId, opcionElegidaId: opcionId, acerto: i < aciertos }),
    )));
    expect(respuestasDe(resultado.intentoId)).toEqual(respuestas.map((respuesta, i) => ({
      ...respuesta, esCorrecta: Number(i < aciertos),
    })).sort((a, b) => a.preguntaId - b.preguntaId));
    expect(conteoIntentos()).toEqual({ intentos: antes.intentos + 1, respuestas: antes.respuestas + 5 });
  });
}

type Respuestas = ReturnType<typeof responderQuiz>;
const invalidos: { caso: string; modificar: (respuestas: Respuestas) => Respuestas; campo: string }[] = [
  { caso: 'cuatro respuestas', modificar: (respuestas) => respuestas.slice(1), campo: 'respuestas' },
  { caso: 'pregunta repetida', modificar: ([primera, ...resto]) => [primera, primera, ...resto.slice(1)], campo: 'respuestas' },
  { caso: 'opción de otra pregunta', modificar: ([primera, ...resto]) => [{ ...primera, opcionId: resto[0].opcionId }, ...resto], campo: 'respuestas.0.opcionId' },
];

for (const { caso, modificar, campo } of invalidos) {
  test(`API-03 / SQL-02 · ${caso} devuelve 400 sin guardar`, async ({ request }) => {
    const respuestas = modificar(responderQuiz(await leerQuiz(request), 3));
    const antes = conteoIntentos();
    const cuerpo = await esperarError(await request.post('/api/intentos', { data: { respuestas } }), 400);
    expect(cuerpo.error.campos).toContainEqual({ campo, motivo: expect.stringMatching(/\S/) });
    expect(conteoIntentos()).toEqual(antes);
  });
}

for (const cambio of ['publicar', 'despublicar', 'eliminar', 'recrear opciones'] as const) {
  test(`API-04 / SQL-02 · ${cambio} invalida el quiz anterior`, async ({ request, admin }) => {
    const datos = preguntaPrueba({ orden: 1, estado: cambio === 'publicar' ? 'borrador' : 'publicada' });
    const { id } = await crearPregunta(admin, datos);
    const quizAnterior = await leerQuiz(request);
    expect(quizAnterior.preguntas.some((pregunta) => pregunta.id === id)).toBe(cambio !== 'publicar');
    const respuestas = responderQuiz(quizAnterior, 3);
    const ruta = `/api/preguntas/${id}`;

    if (cambio === 'eliminar') {
      expect((await admin.delete(ruta)).status()).toBe(204);
    } else {
      const estado = cambio === 'despublicar' ? 'borrador' : 'publicada';
      expect((await admin.put(ruta, { data: { ...datos, estado } })).status()).toBe(200);
    }
    const vigente = await leerQuiz(request);
    const idsVigentes = vigente.preguntas.map((pregunta) => pregunta.id);
    if (cambio === 'recrear opciones') {
      expect(idsVigentes).toEqual(quizAnterior.preguntas.map((pregunta) => pregunta.id));
      const opcionAnterior = respuestas.find(({ preguntaId }) => preguntaId === id)?.opcionId;
      expect(opcionAnterior).toBeDefined();
      expect(vigente.preguntas.find((pregunta) => pregunta.id === id)?.opciones.map((opcion) => opcion.id))
        .not.toContain(opcionAnterior);
    } else {
      expect(idsVigentes.includes(id)).toBe(cambio === 'publicar');
    }
    const antes = conteoIntentos();
    await esperarError(await request.post('/api/intentos', { data: { respuestas } }), 409, 'El quiz se actualizó; vuelve a cargarlo');
    // R5 se evalúa después de validar la cantidad de respuestas.
    await esperarError(await request.post('/api/intentos', { data: { respuestas: respuestas.slice(1) } }), 400);
    if (cambio === 'despublicar') {
      await test.step('El quiz desactualizado tiene prioridad sobre una opción ajena', async () => {
        const [primera, ...resto] = respuestas;
        const ultima = respuestas[4];
        expect(vigente.preguntas.find(({ id }) => id === ultima.preguntaId)?.opciones)
          .toContainEqual(expect.objectContaining({ id: ultima.opcionId }));
        const equivocadas = [{ ...primera, opcionId: ultima.opcionId }, ...resto];
        await esperarError(await request.post('/api/intentos', { data: { respuestas: equivocadas } }), 409, 'El quiz se actualizó; vuelve a cargarlo');
      });
    }
    expect(conteoIntentos()).toEqual(antes);
  });
}

for (const campo of ['preguntaId', 'opcionId'] as const) {
  test(`API-04 / SQL-02 · ${campo} inexistente devuelve 409 sin guardar`, async ({ request }) => {
    const [primera, ...resto] = responderQuiz(await leerQuiz(request), 3);
    const antes = conteoIntentos();
    const respuestas = [{ ...primera, [campo]: idInexistente }, ...resto];
    await esperarError(await request.post('/api/intentos', { data: { respuestas } }), 409, 'El quiz se actualizó; vuelve a cargarlo');
    expect(conteoIntentos()).toEqual(antes);
  });
}

test('SQL-06 · el intento y sus respuestas guardan únicamente datos del quiz', () => {
  expect(columnasDe('intentos')).toEqual(['id', 'puntaje', 'total_preguntas', 'aprobado', 'creado_en']);
  expect(columnasDe('respuestas_intento')).toEqual(['id', 'intento_id', 'pregunta_id', 'opcion_id', 'es_correcta']);
});
