import { Router, type Response } from 'express';
import type { db } from '../db/connection.ts';
import { camposInvalidos, responderError } from '../errores.ts';
import { z } from '../validacion.ts';

const id = z.int('Debe ser un número entero').positive('Debe ser un número positivo');
const idParametro = z.string().trim().regex(/^\d+$/, 'Debe ser un número entero')
  .transform(Number).pipe(id);
const tipo = z.string().trim().pipe(z.enum(['practica', 'quiz'], 'Debe ser practica o quiz'));
const estado = z.string().trim().pipe(z.enum(['borrador', 'publicada'], 'Debe ser borrador o publicada'));
const orden = z.int('Debe ser un número entero').min(1, 'Debe ser mayor o igual a 1')
  .max(999, 'Debe ser menor o igual a 999');
const filtros = z.object({ leccionId: idParametro.optional(), tipo: tipo.optional(), estado: estado.optional() });

function texto(minimo: number, maximo: number) {
  return z.string().trim()
    .refine((valor) => {
      const longitud = [...valor].length;
      return longitud >= minimo && longitud <= maximo;
    }, `Debe tener entre ${minimo} y ${maximo} caracteres`)
    .refine((valor) => !valor.includes('\0'), 'No debe contener caracteres nulos');
}

const opcionComparable = z.object({ texto: z.string().trim(), esCorrecta: z.boolean('Debe ser verdadero o falso') });
const opcionesComparables = z.array(opcionComparable);
const opcion = opcionComparable.extend({ texto: texto(1, 150) });
type Opcion = z.infer<typeof opcion>;

// Cada regla se comprueba aunque fallen otros campos de la misma opción.
const opciones = z.array(z.unknown()).transform((entrada, ctx) => {
  if (entrada.length < 3 || entrada.length > 4) {
    ctx.issues.push({ code: 'custom', message: 'Debe haber entre 3 y 4 opciones', input: entrada });
  }

  const vistas = new Set<string>();
  const validas: Opcion[] = [];
  let correctas = 0;
  for (const [indice, valor] of entrada.entries()) {
    const resultado = opcion.safeParse(valor);
    if (resultado.success) {
      validas.push(resultado.data);
    } else {
      for (const problema of resultado.error.issues) {
        ctx.issues.push({ code: 'custom', path: [indice, ...problema.path], message: problema.message, input: valor });
      }
    }

    if (typeof valor !== 'object' || valor === null) continue;
    if ('esCorrecta' in valor && valor.esCorrecta === true) correctas += 1;
    if ('texto' in valor && typeof valor.texto === 'string') {
      const normalizado = valor.texto.toLowerCase().replace(/\s/gu, '').normalize('NFC');
      if (normalizado && vistas.has(normalizado)) {
        ctx.issues.push({
          code: 'custom', path: [indice, 'texto'], message: 'La opción está repetida', input: valor,
        });
      }
      vistas.add(normalizado);
    }
  }

  if (correctas !== 1) {
    ctx.issues.push({ code: 'custom', message: 'Debe haber exactamente una opción correcta', input: entrada });
  }
  return validas;
});

const pregunta = z.object({
  leccionId: id,
  tipo,
  enunciado: texto(10, 300),
  opciones,
  explicacion: texto(10, 500),
  fuente: texto(3, 200),
  estado,
  orden,
});

const campoEnviado = z.unknown().optional();
const edicionConIntentos = z.object({
  leccionId: campoEnviado,
  tipo: campoEnviado,
  enunciado: campoEnviado,
  explicacion: campoEnviado,
  fuente: campoEnviado,
  opciones: campoEnviado,
  estado: campoEnviado,
  orden: campoEnviado,
}).refine((campos) => Object.keys(campos).length > 0, 'Envía al menos un campo de la pregunta');
const datosEstadoOrden = pregunta.pick({ estado: true, orden: true }).partial();
const camposContenido = ['leccionId', 'tipo', 'enunciado', 'explicacion', 'fuente'] as const;

type Pregunta = z.infer<typeof pregunta>;
type PreguntaFila = Omit<Pregunta, 'opciones'> & { id: number; actualizadoEn: string; tieneIntentos: 0 | 1 };
type OpcionFila = Omit<Opcion, 'esCorrecta'> & { id: number; esCorrecta: 0 | 1 };

function serializarPregunta<T extends { tieneIntentos: 0 | 1 }>({ tieneIntentos, ...fila }: T) {
  return { ...fila, tieneIntentos: tieneIntentos === 1 };
}

export function rutasPreguntas(conexion: typeof db): Router {
  const rutas = Router();
  const columnas = `
    p.id, p.leccion_id AS leccionId, p.tipo, p.enunciado, p.estado, p.orden, p.actualizado_en AS actualizadoEn,
    EXISTS (SELECT 1 FROM respuestas_intento WHERE pregunta_id = p.id) AS tieneIntentos
  `;
  const buscarLista = conexion.prepare<{
    leccionId: number | null; estado: string | null; tipo: string | null;
  }, Omit<PreguntaFila, 'explicacion' | 'fuente'>>(`
    SELECT ${columnas}
    FROM preguntas AS p
    WHERE (@leccionId IS NULL OR p.leccion_id = @leccionId)
      AND (@estado IS NULL OR p.estado = @estado)
      AND (@tipo IS NULL OR p.tipo = @tipo)
    ORDER BY p.tipo = 'practica', CASE WHEN p.tipo = 'practica' THEN p.leccion_id END, p.orden, p.id
  `);
  const buscarPregunta = conexion.prepare<[number], PreguntaFila>(`
    SELECT ${columnas}, p.explicacion, p.fuente FROM preguntas AS p WHERE p.id = ?
  `);
  const buscarOpciones = conexion.prepare<[number], OpcionFila>(`
    SELECT id, texto, es_correcta AS esCorrecta FROM opciones WHERE pregunta_id = ? ORDER BY posicion
  `);
  const buscarLeccion = conexion.prepare<[number]>('SELECT id FROM lecciones WHERE id = ?');
  const datosPregunta = pregunta.extend({
    leccionId: id.refine((valor) => buscarLeccion.get(valor) !== undefined, 'La lección no existe'),
  });

  const insertarPregunta = conexion.prepare(`
    INSERT INTO preguntas (leccion_id, tipo, enunciado, explicacion, fuente, estado, orden)
    VALUES (@leccionId, @tipo, @enunciado, @explicacion, @fuente, @estado, @orden)
  `);
  const insertarOpcion = conexion.prepare(`
    INSERT INTO opciones (pregunta_id, texto, es_correcta, posicion) VALUES (?, ?, ?, ?)
  `);
  const actualizarPregunta = conexion.prepare(`
    UPDATE preguntas
    SET leccion_id = @leccionId, tipo = @tipo, enunciado = @enunciado, explicacion = @explicacion,
        fuente = @fuente, estado = @estado, orden = @orden, actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ','now')
    WHERE id = @id
  `);
  const actualizarEstadoOrden = conexion.prepare(`
    UPDATE preguntas SET estado = ?, orden = ?, actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?
  `);
  const eliminarOpciones = conexion.prepare('DELETE FROM opciones WHERE pregunta_id = ?');
  const eliminarPregunta = conexion.prepare('DELETE FROM preguntas WHERE id = ?');

  function detalle(fila: PreguntaFila) {
    return {
      ...serializarPregunta(fila),
      opciones: buscarOpciones.all(fila.id).map((opcion) => ({ ...opcion, esCorrecta: opcion.esCorrecta === 1 })),
    };
  }

  const buscarDetalle = conexion.transaction((id: number) => {
    const fila = buscarPregunta.get(id);
    return fila && detalle(fila);
  });

  function guardarOpciones(id: number, opciones: Opcion[]): void {
    opciones.forEach(({ texto, esCorrecta }, indice) => insertarOpcion.run(id, texto, Number(esCorrecta), indice + 1));
  }

  function detalleGuardado(id: number) {
    const fila = buscarPregunta.get(id);
    if (!fila) throw new Error('No se encontró la pregunta guardada');
    return detalle(fila);
  }

  const crear = conexion.transaction((cuerpo: unknown) => {
    const datos = datosPregunta.safeParse(cuerpo);
    if (!datos.success) return { estado: 400, campos: camposInvalidos(datos.error) } as const;

    const { opciones, ...campos } = datos.data;
    const id = Number(insertarPregunta.run(campos).lastInsertRowid);
    guardarOpciones(id, opciones);
    return { estado: 201, pregunta: detalleGuardado(id) } as const;
  });

  const editar = conexion.transaction((id: number, cuerpo: unknown) => {
    const actual = buscarPregunta.get(id);
    if (!actual) return { estado: 404 } as const;

    if (actual.tieneIntentos) {
      const envio = edicionConIntentos.safeParse(cuerpo);
      if (!envio.success) return { estado: 400, campos: camposInvalidos(envio.error) } as const;

      const cambioContenido = camposContenido.some((campo) => {
        const valor = envio.data[campo];
        if (valor === undefined) return false;
        return (typeof valor === 'string' ? valor.trim() : valor) !== actual[campo];
      });
      if (cambioContenido) return { estado: 409 } as const;

      if (envio.data.opciones !== undefined) {
        const comparables = opcionesComparables.safeParse(envio.data.opciones);
        if (!comparables.success) return { estado: 409 } as const;

        const nuevas = comparables.data;
        const anteriores = buscarOpciones.all(id);
        if (nuevas.length !== anteriores.length || anteriores.some(({ texto, esCorrecta }, i) =>
          texto !== nuevas[i]?.texto || esCorrecta !== Number(nuevas[i]?.esCorrecta))) {
          return { estado: 409 } as const;
        }
      }

      const datos = datosEstadoOrden.safeParse(envio.data);
      if (!datos.success) return { estado: 400, campos: camposInvalidos(datos.error) } as const;
      actualizarEstadoOrden.run(datos.data.estado ?? actual.estado, datos.data.orden ?? actual.orden, id);
    } else {
      const datos = datosPregunta.safeParse(cuerpo);
      if (!datos.success) return { estado: 400, campos: camposInvalidos(datos.error) } as const;

      const { opciones, ...campos } = datos.data;
      actualizarPregunta.run({ id, ...campos });
      eliminarOpciones.run(id);
      guardarOpciones(id, opciones);
    }
    return { estado: 200, pregunta: detalleGuardado(id) } as const;
  });

  const eliminar = conexion.transaction((id: number) => {
    const fila = buscarPregunta.get(id);
    if (!fila) return 404;
    if (fila.tieneIntentos) return 409;
    eliminarPregunta.run(id);
    return 204;
  });

  function responderGuardado(res: Response, resultado: ReturnType<typeof crear> | ReturnType<typeof editar>) {
    switch (resultado.estado) {
      case 400:
        responderError(res, 400, 'Hay datos inválidos', resultado.campos);
        break;
      case 404:
        responderError(res, 404, 'Pregunta no encontrada');
        break;
      case 409:
        responderError(res, 409, 'Esta pregunta tiene respuestas registradas. Solo puedes cambiar el estado y el orden');
        break;
      default:
        res.status(resultado.estado).json(resultado.pregunta);
    }
  }

  rutas.get('/', (req, res) => {
    const datos = filtros.safeParse(req.query);
    if (!datos.success) {
      responderError(res, 400, 'Hay datos inválidos', camposInvalidos(datos.error));
      return;
    }
    const { leccionId = null, estado = null, tipo = null } = datos.data;
    res.json(buscarLista.all({ leccionId, estado, tipo }).map(serializarPregunta));
  });

  rutas.get('/:id', (req, res) => {
    const id = idParametro.safeParse(req.params.id);
    const pregunta = id.success && buscarDetalle(id.data);
    if (!pregunta) {
      responderError(res, 404, 'Pregunta no encontrada');
      return;
    }
    res.json(pregunta);
  });

  rutas.post('/', (req, res) => {
    responderGuardado(res, crear.immediate(req.body));
  });

  rutas.put('/:id', (req, res) => {
    const id = idParametro.safeParse(req.params.id);
    responderGuardado(res, id.success ? editar.immediate(id.data, req.body) : { estado: 404 });
  });

  rutas.delete('/:id', (req, res) => {
    const id = idParametro.safeParse(req.params.id);
    const resultado = id.success ? eliminar.immediate(id.data) : 404;
    if (resultado === 404) {
      responderError(res, 404, 'Pregunta no encontrada');
    } else if (resultado === 409) {
      responderError(res, 409, 'Esta pregunta tiene respuestas registradas; puedes pasarla a borrador');
    } else {
      res.status(204).end();
    }
  });

  return rutas;
}
