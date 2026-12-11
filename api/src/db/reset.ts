import { readFileSync } from 'node:fs';
import { hashSync } from 'bcryptjs';
import { obligatoria, rutaBaseDatos } from '../entorno.ts';
import { z } from '../validacion.ts';
import { sembrar } from './seed.ts';
import { abrirSqlite, tablas } from './sqlite.ts';

const entorno = z.object({
  DB_PATH: obligatoria,
  ADMIN_USUARIO: obligatoria,
  ADMIN_CONTRASENA: obligatoria,
}).safeParse(process.env);

if (!entorno.success) {
  console.error('No se pudo reiniciar la base de datos. Revisa las variables de entorno:');
  for (const problema of entorno.error.issues) {
    console.error(`- ${problema.path.join('.')}: ${problema.message}`);
  }
  process.exit(1);
}

const { DB_PATH, ADMIN_USUARIO, ADMIN_CONTRASENA } = entorno.data;
const ruta = rutaBaseDatos(DB_PATH);
const esquema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const hashContrasena = hashSync(ADMIN_CONTRASENA, 12);
const db = abrirSqlite(ruta, { crear: true });
try {
  db.transaction(() => {
    for (const tabla of tablas) db.exec(`DROP TABLE IF EXISTS ${tabla}`);
    db.exec(esquema);
    sembrar(db, ADMIN_USUARIO, hashContrasena);
  }).immediate();
} finally {
  db.close();
}

console.log(`Base de datos reiniciada en ${ruta}`);
