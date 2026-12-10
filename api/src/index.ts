import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import express from 'express';
import { z } from 'zod';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const obligatoria = z.string('Es obligatoria.').trim().min(1, 'Es obligatoria.');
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

const app = express();
app.get('/api/salud', (_req, res) => {
  res.json({ estado: 'ok' });
});

app.use((_req, res) => {
  res.status(404).json({
    error: { codigo: 'NO_ENCONTRADO', mensaje: 'Ruta no encontrada.', campos: [] },
  });
});

const api = app.listen(entorno.data.PORT, 'localhost');
await once(api, 'listening');
console.log(`API disponible en http://localhost:${entorno.data.PORT}`);
