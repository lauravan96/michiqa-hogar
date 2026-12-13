import { abrirSqlite } from '../../api/src/db/sqlite.ts';

function conBase<T>(operacion: (db: ReturnType<typeof abrirSqlite>) => T): T {
  const ruta = process.env.MICHIQA_DB_PRUEBAS;
  if (!ruta || ruta !== process.env.DB_PATH) throw new Error('Falta la ruta de la base temporal de Playwright.');
  const db = abrirSqlite(ruta);
  try {
    return operacion(db);
  } finally {
    db.close();
  }
}

export function opcionesDe(preguntaId: number) {
  return conBase((db) => db.prepare<[number], { id: number; esCorrecta: 0 | 1 }>(`
    SELECT id, es_correcta AS esCorrecta FROM opciones WHERE pregunta_id = ? ORDER BY posicion
  `).all(preguntaId));
}

export function respuestasDe(intentoId: number) {
  return conBase((db) => db.prepare<[number], { preguntaId: number; opcionId: number; esCorrecta: 0 | 1 }>(`
    SELECT pregunta_id AS preguntaId, opcion_id AS opcionId, es_correcta AS esCorrecta
    FROM respuestas_intento WHERE intento_id = ? ORDER BY pregunta_id
  `).all(intentoId));
}

export function conteoIntentos() {
  const conteo = conBase((db) => db.prepare<[], { intentos: number; respuestas: number }>(`
    SELECT (SELECT COUNT(*) FROM intentos) AS intentos, (SELECT COUNT(*) FROM respuestas_intento) AS respuestas
  `).get());
  if (!conteo) throw new Error('No se obtuvo el conteo de intentos y respuestas.');
  return conteo;
}

export function conteoPreguntasYOpciones() {
  const conteo = conBase((db) => db.prepare<[], { preguntas: number; opciones: number }>(`
    SELECT (SELECT COUNT(*) FROM preguntas) AS preguntas, (SELECT COUNT(*) FROM opciones) AS opciones
  `).get());
  if (!conteo) throw new Error('No se obtuvo el conteo de preguntas y opciones.');
  return conteo;
}

export function columnasDe(tabla: 'intentos' | 'respuestas_intento') {
  return conBase((db) => db.prepare<[string], { name: string }>('SELECT name FROM pragma_table_info(?) ORDER BY cid')
    .all(tabla).map(({ name }) => name));
}

export function prepararLimpieza() {
  const { ultimoIntento, ultimaPregunta } = conBase((db) => ({
    ultimoIntento: db.prepare<[], number>('SELECT COALESCE(MAX(id), 0) FROM intentos').pluck().get(),
    ultimaPregunta: db.prepare<[], number>('SELECT COALESCE(MAX(id), 0) FROM preguntas').pluck().get(),
  }));

  return () => conBase((db) => db.transaction(() => {
    // Las claves foráneas eliminan las respuestas con el intento y las opciones con la pregunta.
    db.prepare('DELETE FROM intentos WHERE id > ?').run(ultimoIntento);
    db.prepare('DELETE FROM preguntas WHERE id > ?').run(ultimaPregunta);
  }).immediate());
}
