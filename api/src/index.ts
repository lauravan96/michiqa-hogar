import { once } from 'node:events';
import express from 'express';
import { cerrarHttp, registrarCierre } from './cierre.ts';
import { BaseNoInicializada } from './db/sqlite.ts';
import { obligatoria } from './entorno.ts';
import { responderError, responderErrorInterno, responderErrorJson } from './errores.ts';
import { rutasLecciones } from './rutas/lecciones.ts';
import { rutasQuiz } from './rutas/quiz.ts';
import { z } from './validacion.ts';

const entorno = z.object({
  PORT: obligatoria.pipe(
    z.coerce.number<string>('Debe ser un número entero.')
      .int('Debe ser un número entero.')
      .min(1, 'Debe ser mayor o igual a 1.')
      .max(65535, 'Debe ser menor o igual a 65535.'),
  ),
  DB_PATH: obligatoria,
  JWT_SECRET: obligatoria.pipe(z.string().min(32, 'Debe tener al menos 32 caracteres.')),
  ADMIN_USUARIO: obligatoria,
  ADMIN_CONTRASENA: obligatoria,
}).safeParse(process.env);

if (!entorno.success) {
  console.error('No se pudo iniciar la API. Revisa las variables de entorno:');
  for (const problema of entorno.error.issues) {
    console.error(`- ${problema.path.join('.')}: ${problema.message}`);
  }
  process.exit(1);
}

const puerto = entorno.data.PORT;

export async function iniciarApi(): Promise<() => Promise<void>> {
  const { db } = await import('./db/connection.ts').catch((error: unknown) => {
    if (!(error instanceof BaseNoInicializada)) throw error;
    console.error(error.message);
    process.exit(1);
  });
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use(responderErrorJson);
  app.get('/api/salud', (_req, res) => {
    res.json({ estado: 'ok' });
  });

  app.use('/api', rutasLecciones(db), rutasQuiz(db));
  app.use((_req, res) => {
    responderError(res, 404, 'Ruta no encontrada.');
  });
  app.use(responderErrorInterno);

  try {
    const api = app.listen(puerto, 'localhost');
    await once(api, 'listening');
    console.log(`API disponible en http://localhost:${puerto}`);

    return async () => {
      try {
        await cerrarHttp(api);
      } finally {
        db.close();
      }
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

if (import.meta.main) {
  const inicio = iniciarApi();
  registrarCierre(inicio);
  await inicio;
}
