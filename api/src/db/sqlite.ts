import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';

// Orden inverso al de creación, con las tablas dependientes primero.
export const tablas = ['respuestas_intento', 'intentos', 'opciones', 'preguntas', 'fuentes_leccion', 'lecciones', 'admin'];

export class BaseNoInicializada extends Error {
  constructor() {
    super('La base de datos no está inicializada. Ejecuta npm run db:reset.');
  }
}

export function abrirSqlite(ruta: string, { crear = false } = {}): Database.Database {
  if (crear) mkdirSync(dirname(ruta), { recursive: true });
  const db = new Database(ruta, { fileMustExist: !crear });
  db.pragma('foreign_keys = ON');
  return db;
}
