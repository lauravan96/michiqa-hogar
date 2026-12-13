import { expect, type APIRequestContext } from '@playwright/test';
import { limitesPregunta, preguntaPrueba } from '../data/preguntas.ts';
import { conteoPreguntasYOpciones } from '../utils/db.ts';
import { test } from '../fixtures.ts';
import { crearPregunta, esperarError, idInexistente, leerQuiz, responderQuiz, type PreguntaAdmin } from './fixtures.ts';

for (const { caso, cambios, error, guardado } of limitesPregunta) {
  test(`API-07${error ? ' / SQL-07' : ''} · ${caso}`, async ({ admin }) => {
    const data = preguntaPrueba(cambios);
    const antes = error ? conteoPreguntasYOpciones() : undefined;
    const respuesta = await admin.post('/api/preguntas', { data });
    if (error) {
      const cuerpo = await esperarError(respuesta, 400);
      expect(cuerpo.error.campos).toContainEqual(error);
      expect(conteoPreguntasYOpciones()).toEqual(antes);
    } else {
      expect(respuesta.status()).toBe(201);
      const pregunta = await respuesta.json();
      expect(pregunta).toMatchObject({ ...data, ...guardado, id: expect.any(Number), tieneIntentos: false });
      const detalle = await admin.get(`/api/preguntas/${pregunta.id}`);
      expect(detalle.status()).toBe(200);
      expect(await detalle.json()).toEqual(pregunta);
    }
  });
}

test('API-07 / R7 · publicar una práctica no cambia el quiz público', async ({ request, admin }) => {
  const original = await leerQuiz(request);
  await crearPregunta(admin, preguntaPrueba({ tipo: 'practica', estado: 'publicada', orden: 1 }));
  expect(await leerQuiz(request)).toEqual(original);
});

test('API-12 · editar sin intentos, rechazar un cambio inválido y alternar publicación', async ({ request, admin }) => {
  const original = await leerQuiz(request);
  const datos = preguntaPrueba({ orden: 1 });
  const { id } = await crearPregunta(admin, datos);
  const ruta = `/api/preguntas/${id}`;
  const cambios = { ...datos, enunciado: `${datos.enunciado} editada`, estado: 'publicada' };
  const edicion = await admin.put(ruta, { data: cambios });
  expect(edicion.status()).toBe(200);
  const editada = await edicion.json();
  expect(editada).toMatchObject({ ...cambios, id });
  const publicadas = (await leerQuiz(request)).preguntas;
  const [primera, segunda, tercera, cuarta] = original.preguntas.map((pregunta) => pregunta.id);
  // La semilla tiene órdenes 1 a 5. La nueva empata con la primera y su ID es mayor.
  expect(id).toBeGreaterThan(primera);
  expect(publicadas.map((pregunta) => pregunta.id)).toEqual([primera, id, segunda, tercera, cuarta]);
  expect(publicadas[1].enunciado).toBe(cambios.enunciado);

  const invalida = { ...cambios, opciones: cambios.opciones.map(({ texto }) => ({ texto, esCorrecta: false })) };
  const cuerpo = await esperarError(await admin.put(ruta, { data: invalida }), 400);
  expect(cuerpo.error.campos).toContainEqual({ campo: 'opciones', motivo: expect.stringMatching(/\S/) });
  const detalle = await admin.get(ruta);
  expect(detalle.status()).toBe(200);
  expect(await detalle.json()).toEqual(editada);

  const borrador = await admin.put(ruta, { data: { ...cambios, estado: 'borrador' } });
  expect(borrador.status()).toBe(200);
  expect(await leerQuiz(request)).toEqual(original);
});

test('API-09 · consultar, editar y eliminar una pregunta inexistente devuelve 404', async ({ admin }) => {
  const ruta = `/api/preguntas/${idInexistente}`;
  await esperarError(await admin.get(ruta), 404, 'Pregunta no encontrada');
  await esperarError(await admin.put(ruta, { data: preguntaPrueba() }), 404, 'Pregunta no encontrada');
  await esperarError(await admin.delete(ruta), 404, 'Pregunta no encontrada');
});

async function preguntaConIntento(request: APIRequestContext, admin: APIRequestContext) {
  const pregunta = await crearPregunta(admin, preguntaPrueba({ estado: 'publicada', orden: 1 }));
  const quiz = await leerQuiz(request);
  const respuestas = responderQuiz(quiz, 3);
  expect(respuestas.some(({ preguntaId }) => preguntaId === pregunta.id)).toBe(true);
  expect((await request.post('/api/intentos', { data: { respuestas } })).status()).toBe(201);
  const ruta = `/api/preguntas/${pregunta.id}`;
  const detalle = await admin.get(ruta);
  expect(detalle.status()).toBe(200);
  const original: PreguntaAdmin = await detalle.json();
  expect(original.tieneIntentos).toBe(true);
  return { ruta, original };
}

test('API-08 / R9 · 409 para cambios de contenido, incluso fuera de límites, y 200 para estado u orden', async ({ request, admin }) => {
  const { ruta, original } = await preguntaConIntento(request, admin);
  const opciones = original.opciones.map((opcion, indice) => indice === 0 ? { ...opcion, texto: 'Otra opción' } : opcion);
  for (const data of [{ enunciado: 'Nuevo enunciado válido' }, { enunciado: 'x' }, { ...original, opciones }]) {
    await esperarError(await admin.put(ruta, { data }), 409);
    const detalle = await admin.get(ruta);
    expect(detalle.status()).toBe(200);
    expect(await detalle.json()).toEqual(original);
  }

  const { actualizadoEn: _fecha, ...contenido } = original;
  const orden = await admin.put(ruta, { data: { ...original, orden: 999 } });
  expect(orden.status()).toBe(200);
  const reordenada: PreguntaAdmin = await orden.json();
  expect(reordenada).toMatchObject({ ...contenido, orden: 999 });
  const estado = await admin.put(ruta, { data: { ...reordenada, estado: 'borrador' } });
  expect(estado.status()).toBe(200);
  expect(await estado.json()).toMatchObject({ ...contenido, orden: 999, estado: 'borrador' });
});

test('API-08 / R9 · orden o estado inválido con intentos devuelve 400', async ({ request, admin }) => {
  const { ruta, original } = await preguntaConIntento(request, admin);
  const orden = await esperarError(await admin.put(ruta, { data: { ...original, orden: 0 } }), 400);
  expect(orden.error.campos).toContainEqual({ campo: 'orden', motivo: 'Debe ser mayor o igual a 1' });
  const estado = await esperarError(await admin.put(ruta, { data: { ...original, estado: 'otro' } }), 400);
  expect(estado.error.campos).toContainEqual({ campo: 'estado', motivo: 'Debe ser borrador o publicada' });
  const detalle = await admin.get(ruta);
  expect(detalle.status()).toBe(200);
  expect(await detalle.json()).toEqual(original);
});

test('API-09 · eliminar una pregunta con intentos devuelve 409 y conserva la pregunta', async ({ request, admin }) => {
  const { ruta, original } = await preguntaConIntento(request, admin);
  await esperarError(await admin.delete(ruta), 409, 'Esta pregunta tiene respuestas registradas; puedes pasarla a borrador');
  const detalle = await admin.get(ruta);
  expect(detalle.status()).toBe(200);
  expect(await detalle.json()).toEqual(original);
});

test('API-09 · eliminar una pregunta sin intentos devuelve 204 y deja de aparecer', async ({ admin }) => {
  const { id } = await crearPregunta(admin, preguntaPrueba());
  const ruta = `/api/preguntas/${id}`;
  const respuesta = await admin.delete(ruta);
  expect(respuesta.status()).toBe(204);
  expect(await respuesta.text()).toBe('');
  await esperarError(await admin.get(ruta), 404);
});
