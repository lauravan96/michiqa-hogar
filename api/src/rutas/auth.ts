import { compare } from 'bcryptjs';
import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { db } from '../db/connection.ts';
import { camposInvalidos, responderError } from '../errores.ts';
import { z } from '../validacion.ts';

const obligatorio = z.string('Este campo es obligatorio').trim().min(1, 'Este campo es obligatorio');
const credenciales = z.object({ usuario: obligatorio, contrasena: obligatorio });
const duracionSesion = 8 * 60 * 60;
// Mismo costo (12) que los hashes creados por db:reset.
const hashFicticio = '$2b$12$YDdVzDugU/uPtIYKNyNgZ.qbsbY6uH6wE3eLbuWT.mXh0w3nFdiBy';

export function rutasAuth(conexion: typeof db, secreto: string): Router {
  const rutas = Router();
  const buscarAdmin = conexion.prepare<[string], { id: number; hashContrasena: string }>(`
    SELECT id, hash_contrasena AS hashContrasena FROM admin WHERE usuario = ?
  `);

  rutas.post('/login', async (req, res) => {
    const datos = credenciales.safeParse(req.body);
    if (!datos.success) {
      responderError(res, 400, 'Hay datos inválidos', camposInvalidos(datos.error));
      return;
    }

    const { usuario, contrasena } = datos.data;
    const admin = buscarAdmin.get(usuario);
    const coincide = await compare(contrasena, admin?.hashContrasena ?? hashFicticio);
    if (!admin || !coincide) {
      responderError(res, 401, 'Usuario o contraseña incorrectos');
      return;
    }

    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + duracionSesion;
    const token = jwt.sign({ sub: String(admin.id), iat, exp }, secreto, { algorithm: 'HS256' });
    res.json({ token, expiraEn: new Date(exp * 1000).toISOString().replace('.000Z', 'Z') });
  });

  return rutas;
}

// R6: cerrar sesión borra el token del navegador. La API lo acepta hasta que vence.
export function exigirSesion(secreto: string): RequestHandler {
  return (req, res, next) => {
    const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (token) {
      try {
        const sesion = jwt.verify(token, secreto, { algorithms: ['HS256'] });
        if (typeof sesion === 'object' && typeof sesion.sub === 'string' && typeof sesion.exp === 'number') {
          next();
          return;
        }
      } catch (error) {
        if (!(error instanceof jwt.JsonWebTokenError)) throw error;
      }
    }
    responderError(res, 401, 'Tu sesión venció, inicia sesión de nuevo');
  };
}
