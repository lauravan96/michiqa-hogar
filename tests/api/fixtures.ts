import { expect, test as base, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { DatosPregunta } from '../data/preguntas.ts';
import { opcionesDe, prepararLimpieza } from '../utils/db.ts';

type Quiz = {
  disponible: boolean;
  preguntas: { id: number; enunciado: string; opciones: { id: number; texto: string }[] }[];
};

export type PreguntaAdmin = Omit<DatosPregunta, 'opciones'> & {
  id: number;
  tieneIntentos: boolean;
  actualizadoEn: string;
  opciones: (DatosPregunta['opciones'][number] & { id: number })[];
};

export const idInexistente = Number.MAX_SAFE_INTEGER;

export function variablePrueba(nombre: 'ADMIN_USUARIO' | 'ADMIN_CONTRASENA' | 'JWT_SECRET') {
  const valor = process.env[nombre];
  if (!process.env.MICHIQA_DB_PRUEBAS || !valor) throw new Error(`Falta ${nombre} en el entorno de pruebas.`);
  return valor;
}

export function credenciales() {
  return { usuario: variablePrueba('ADMIN_USUARIO'), contrasena: variablePrueba('ADMIN_CONTRASENA') };
}

export const test = base.extend<{ baseAislada: void; admin: APIRequestContext }>({
  baseAislada: [async ({}, usar) => {
    const limpiar = prepararLimpieza();
    try {
      await usar();
    } finally {
      limpiar();
    }
  }, { auto: true }],
  admin: async ({ request, playwright }, usar) => {
    const acceso = await request.post('/api/auth/login', { data: credenciales() });
    expect(acceso.status()).toBe(200);
    const { token }: { token: string } = await acceso.json();
    const admin = await playwright.request.newContext({
      baseURL: new URL(acceso.url()).origin,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    try {
      await usar(admin);
    } finally {
      await admin.dispose();
    }
  },
});

export async function leerQuiz(request: APIRequestContext): Promise<Quiz> {
  const respuesta = await request.get('/api/quiz');
  expect(respuesta.status()).toBe(200);
  return respuesta.json();
}

export function responderQuiz(quiz: Quiz, aciertos: number) {
  expect(quiz.disponible).toBe(true);
  expect(quiz.preguntas).toHaveLength(5);
  return quiz.preguntas.map(({ id, opciones }, indice) => {
    const esCorrecta = indice < aciertos ? 1 : 0;
    const elegida = opcionesDe(id).find((opcion) => opcion.esCorrecta === esCorrecta);
    if (!elegida || !opciones.some((opcion) => opcion.id === elegida.id)) {
      throw new Error(`No se encontró en el quiz una opción de prueba para la pregunta ${id}.`);
    }
    return { preguntaId: id, opcionId: elegida.id };
  });
}

export async function crearPregunta(admin: APIRequestContext, data: DatosPregunta): Promise<PreguntaAdmin> {
  const respuesta = await admin.post('/api/preguntas', { data });
  expect(respuesta.status()).toBe(201);
  return respuesta.json();
}

export async function esperarError(respuesta: APIResponse, estado: 400 | 401 | 404 | 409, mensaje?: string) {
  const codigos = { 400: 'VALIDACION', 401: 'NO_AUTORIZADO', 404: 'NO_ENCONTRADO', 409: 'CONFLICTO' };
  expect(respuesta.status()).toBe(estado);
  const cuerpo = await respuesta.json();
  expect(cuerpo).toMatchObject({ error: { codigo: codigos[estado], mensaje: mensaje ?? expect.stringMatching(/\S/) } });
  return cuerpo;
}
