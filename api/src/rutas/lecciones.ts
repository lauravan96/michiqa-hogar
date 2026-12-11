import { Router } from 'express';
import type { db } from '../db/connection.ts';
import { responderError } from '../errores.ts';

type Leccion = { id: number; slug: string; titulo: string; contenido: string };
type Practica = { id: number; enunciado: string; explicacion: string; fuente: string };
type OpcionPractica = { id: number; texto: string; esCorrecta: 0 | 1 };

export function rutasLecciones(conexion: typeof db): Router {
  const rutas = Router();

  const obtenerDetalle = conexion.transaction((slug: string) => {
    const leccion = conexion.prepare<[string], Leccion>(`
      SELECT id, slug, titulo, contenido FROM lecciones WHERE slug = ?
    `).get(slug);
    if (!leccion) return undefined;

    const fuentes = conexion.prepare(`
      SELECT entidad, titulo, url, fecha_publicacion AS fechaPublicacion, fecha_consulta AS fechaConsulta
      FROM fuentes_leccion WHERE leccion_id = ? ORDER BY id
    `).all(leccion.id);
    const pregunta = conexion.prepare<[number], Practica>(`
      SELECT id, enunciado, explicacion, fuente
      FROM preguntas
      WHERE leccion_id = ? AND tipo = 'practica' AND estado = 'publicada'
      ORDER BY orden, id LIMIT 1
    `).get(leccion.id);
    const practica = pregunta ? {
      ...pregunta,
      opciones: conexion.prepare<[number], OpcionPractica>(`
        SELECT id, texto, es_correcta AS esCorrecta FROM opciones WHERE pregunta_id = ? ORDER BY posicion
      `).all(pregunta.id).map(({ id, texto, esCorrecta }) => ({ id, texto, esCorrecta: esCorrecta === 1 })),
    } : null;

    return { ...leccion, fuentes, practica };
  });

  rutas.get('/lecciones', (_req, res) => {
    res.json(conexion.prepare('SELECT id, slug, titulo, resumen, orden FROM lecciones ORDER BY orden').all());
  });

  rutas.get('/lecciones/:slug', (req, res) => {
    const leccion = obtenerDetalle(req.params.slug);
    if (!leccion) {
      responderError(res, 404, 'Lección no encontrada');
      return;
    }
    res.json(leccion);
  });

  return rutas;
}
