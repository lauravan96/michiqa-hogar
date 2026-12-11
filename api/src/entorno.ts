import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { z } from './validacion.ts';

const raizRepositorio = fileURLToPath(new URL('../../', import.meta.url));
const variables = ['PORT', 'DB_PATH', 'JWT_SECRET', 'ADMIN_USUARIO', 'ADMIN_CONTRASENA'];

if (variables.some((variable) => process.env[variable] === undefined)) {
  config({ path: resolve(raizRepositorio, '.env'), quiet: true });
}

export const obligatoria = z.string('Es obligatoria.').trim().min(1, 'Es obligatoria.');

export function rutaBaseDatos(ruta: string): string {
  return resolve(raizRepositorio, ruta);
}
