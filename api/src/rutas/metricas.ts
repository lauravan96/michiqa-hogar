import { Router } from 'express';
import type { db } from '../db/connection.ts';

type MetricaPregunta = {
  preguntaId: number;
  enunciado: string;
  respuestas: number;
  aciertos: number;
  porcentajeAcierto: number;
};

export function rutasMetricas(conexion: typeof db): Router {
  const rutas = Router();
  const totales = conexion.prepare<[], { totalIntentos: number; porcentajeAprobados: number | null }>(`
    SELECT COUNT(*) AS totalIntentos, ROUND(100.0 * AVG(aprobado)) AS porcentajeAprobados
    FROM intentos
  `);
  const porPregunta = conexion.prepare<[], MetricaPregunta>(`
    SELECT p.id AS preguntaId, p.enunciado, COUNT(*) AS respuestas, SUM(r.es_correcta) AS aciertos,
           ROUND(100.0 * SUM(r.es_correcta) / COUNT(*)) AS porcentajeAcierto
    FROM respuestas_intento AS r
    JOIN preguntas AS p ON p.id = r.pregunta_id
    GROUP BY p.id
    ORDER BY p.orden, p.id
  `);
  const obtenerMetricas = conexion.transaction(() => ({
    ...totales.get(),
    porPregunta: porPregunta.all(),
  }));

  rutas.get('/', (_req, res) => {
    res.json(obtenerMetricas());
  });

  return rutas;
}
