import { existsSync } from 'node:fs';
import { obligatoria, rutaBaseDatos } from '../entorno.ts';
import { abrirSqlite, BaseNoInicializada, tablas } from './sqlite.ts';

const ruta = rutaBaseDatos(obligatoria.parse(process.env.DB_PATH));
if (!existsSync(ruta)) throw new BaseNoInicializada();

export const db = abrirSqlite(ruta);
try {
  const existentes = db.prepare<[], { name: string }>("SELECT name FROM sqlite_schema WHERE type = 'table'").all();
  const nombres = new Set(existentes.map(({ name }) => name));
  if (tablas.some((tabla) => !nombres.has(tabla))) throw new BaseNoInicializada();
} catch (error) {
  db.close();
  throw error;
}
