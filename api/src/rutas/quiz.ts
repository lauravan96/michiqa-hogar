import { Router } from 'express';
import type { db } from '../db/connection.ts';
import { responderError } from '../errores.ts';
import { z } from '../validacion.ts';

const totalPreguntas = 5;
const umbralAprobacion = 3;

const id = z.int('Debe ser un número entero');
const intento = z.object({
  respuestas: z.array(z.object({ preguntaId: id, opcionId: id }))
    .length(totalPreguntas, 'Debe haber exactamente 5 respuestas')
    .refine((respuestas) => new Set(respuestas.map(({ preguntaId }) => preguntaId)).size === respuestas.length,
      'Cada pregunta debe aparecer una sola vez'),
});

type Respuesta = z.infer<typeof intento>['respuestas'][number];
type PreguntaPublica = { id: number; enunciado: string };
type Correccion = {
  explicacion: string;
  fuente: string;
  acierto: 0 | 1;
  opcionCorrectaId: number | null;
};

export function rutasQuiz(conexion: typeof db): Router {
  const rutas = Router();

  function buscarQuiz(): PreguntaPublica[] {
    return conexion.prepare<[number], PreguntaPublica>(`
      SELECT id, enunciado FROM preguntas
      WHERE tipo = 'quiz' AND estado = 'publicada'
      ORDER BY orden, id LIMIT ?
    `).all(totalPreguntas);
  }

  const obtenerQuiz = conexion.transaction(() => {
    const preguntas = buscarQuiz();
    if (preguntas.length < totalPreguntas) {
      return { disponible: false, mensaje: 'Quiz en preparación', preguntas: [] };
    }

    const buscarOpcionesPublicas = conexion.prepare(`
      SELECT id, texto FROM opciones WHERE pregunta_id = ? ORDER BY posicion
    `);
    return {
      disponible: true,
      preguntas: preguntas.map((pregunta) => ({ ...pregunta, opciones: buscarOpcionesPublicas.all(pregunta.id) })),
    };
  });

  const registrarIntento = conexion.transaction((respuestas: Respuesta[]) => {
    const idsEnviados = new Set(respuestas.map(({ preguntaId }) => preguntaId));
    const preguntasActuales = buscarQuiz();
    if (preguntasActuales.length !== totalPreguntas || preguntasActuales.some(({ id }) => !idsEnviados.has(id))) {
      return { estado: 409 } as const;
    }
    const buscarOpcion = conexion.prepare<[number]>('SELECT id FROM opciones WHERE id = ?');
    if (respuestas.some(({ opcionId }) => !buscarOpcion.get(opcionId))) {
      return { estado: 409 } as const;
    }

    const buscarCorreccion = conexion.prepare<[number, number], Correccion>(`
      SELECT p.explicacion, p.fuente, elegida.es_correcta AS acierto,
             (SELECT id FROM opciones WHERE pregunta_id = p.id AND es_correcta = 1) AS opcionCorrectaId
      FROM preguntas AS p
      JOIN opciones AS elegida ON elegida.pregunta_id = p.id AND elegida.id = ?
      WHERE p.id = ? AND p.tipo = 'quiz'
    `);
    const correcciones = [];
    for (const [indice, { preguntaId, opcionId }] of respuestas.entries()) {
      const correccion = buscarCorreccion.get(opcionId, preguntaId);
      if (!correccion) {
        return { estado: 400, campo: `respuestas.${indice}.opcionId`, motivo: 'La opción debe pertenecer a su pregunta' } as const;
      }
      const { acierto, ...retro } = correccion;
      correcciones.push({ ...retro, preguntaId, opcionElegidaId: opcionId, acerto: acierto === 1 });
    }

    const retroalimentacion = correcciones.map(({ opcionCorrectaId, ...retro }) => {
      if (opcionCorrectaId === null) throw new Error('Una pregunta del quiz no tiene opción correcta');
      return { ...retro, opcionCorrectaId };
    });
    const puntaje = retroalimentacion.filter(({ acerto }) => acerto).length;
    const aprobado = puntaje >= umbralAprobacion;
    const { lastInsertRowid } = conexion.prepare(`
      INSERT INTO intentos (puntaje, total_preguntas, aprobado) VALUES (?, ?, ?)
    `).run(puntaje, totalPreguntas, Number(aprobado));
    const insertarRespuesta = conexion.prepare(`
      INSERT INTO respuestas_intento (intento_id, pregunta_id, opcion_id, es_correcta) VALUES (?, ?, ?, ?)
    `);
    for (const { preguntaId, opcionElegidaId, acerto } of retroalimentacion) {
      insertarRespuesta.run(lastInsertRowid, preguntaId, opcionElegidaId, Number(acerto));
    }

    return {
      estado: 201,
      resultado: { intentoId: Number(lastInsertRowid), puntaje, total: totalPreguntas, aprobado, retroalimentacion },
    } as const;
  });

  rutas.get('/quiz', (_req, res) => {
    res.json(obtenerQuiz());
  });

  rutas.post('/intentos', (req, res) => {
    const datos = intento.safeParse(req.body);
    if (!datos.success) {
      const campos = datos.error.issues.map(({ path, message }) => ({
        campo: path.join('.') || 'cuerpo', motivo: message,
      }));
      responderError(res, 400, 'Hay datos inválidos', campos);
      return;
    }

    const resultado = registrarIntento.immediate(datos.data.respuestas);
    if (resultado.estado === 400) {
      responderError(res, 400, 'Hay datos inválidos', [{ campo: resultado.campo, motivo: resultado.motivo }]);
    } else if (resultado.estado === 409) {
      responderError(res, 409, 'El quiz se actualizó; vuelve a cargarlo');
    } else {
      res.status(201).json(resultado.resultado);
    }
  });

  return rutas;
}
