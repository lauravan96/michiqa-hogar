import type Database from 'better-sqlite3';
import { lecciones, preguntas } from './contenido.ts';

export function sembrar(db: Database.Database, usuario: string, hashContrasena: string): void {
  db.prepare('INSERT INTO admin (usuario, hash_contrasena) VALUES (?, ?)')
    .run(usuario, hashContrasena);

  const insertarLeccion = db.prepare(`
    INSERT INTO lecciones (slug, titulo, resumen, contenido, orden)
    VALUES (@slug, @titulo, @resumen, @contenido, @orden)
  `);
  const insertarFuente = db.prepare(`
    INSERT INTO fuentes_leccion (leccion_id, entidad, titulo, url, fecha_publicacion, fecha_consulta)
    VALUES (@leccionId, @entidad, @titulo, @url, @fechaPublicacion, @fechaConsulta)
  `);
  const insertarPregunta = db.prepare(`
    INSERT INTO preguntas (leccion_id, tipo, enunciado, explicacion, fuente, estado, orden)
    VALUES (@leccionId, @tipo, @enunciado, @explicacion, @fuente, 'publicada', @orden)
  `);
  const insertarOpcion = db.prepare(`
    INSERT INTO opciones (pregunta_id, texto, es_correcta, posicion) VALUES (?, ?, ?, ?)
  `);

  const idsLecciones = new Map<string, number | bigint>();
  for (const { fuentes, ...leccion } of lecciones) {
    const leccionId = insertarLeccion.run(leccion).lastInsertRowid;
    idsLecciones.set(leccion.slug, leccionId);
    for (const fuente of fuentes) {
      insertarFuente.run({ leccionId, ...fuente });
    }
  }

  for (const { leccionSlug, correcta, opciones, ...pregunta } of preguntas) {
    const leccionId = idsLecciones.get(leccionSlug);
    if (leccionId === undefined) {
      throw new Error(`No existe la lección ${leccionSlug}.`);
    }

    const preguntaId = insertarPregunta.run({ leccionId, ...pregunta }).lastInsertRowid;
    opciones.forEach((texto, indice) => {
      const posicion = indice + 1;
      insertarOpcion.run(preguntaId, texto, Number(posicion === correcta), posicion);
    });
  }
}
