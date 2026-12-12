import { estados, tipos, type CampoInvalido, type DetallePregunta, type Leccion } from './api.ts';

type Opcion = { texto: string; esCorrecta: boolean };

export type DatosFormulario = {
  leccionId: string;
  tipo: string;
  enunciado: string;
  opciones: Opcion[];
  explicacion: string;
  fuente: string;
  estado: string;
  orden: string;
};

export function opcionVacia(): Opcion {
  return { texto: '', esCorrecta: false };
}

export function datosIniciales(pregunta?: DetallePregunta): DatosFormulario {
  if (!pregunta) return {
    leccionId: '', tipo: '', enunciado: '', opciones: Array.from({ length: 3 }, opcionVacia),
    explicacion: '', fuente: '', estado: 'borrador', orden: '1',
  };
  return {
    leccionId: String(pregunta.leccionId), tipo: pregunta.tipo, enunciado: pregunta.enunciado,
    opciones: pregunta.opciones.map(({ texto, esCorrecta }) => ({ texto, esCorrecta })),
    explicacion: pregunta.explicacion, fuente: pregunta.fuente, estado: pregunta.estado, orden: String(pregunta.orden),
  };
}

export function validarPregunta(datos: DatosFormulario, lecciones: Leccion[], bloqueada: boolean) {
  const errores: CampoInvalido[] = [];
  function validarTexto(campo: string, valor: string, minimo: number, maximo: number) {
    const longitud = [...valor.trim()].length;
    if (longitud < minimo || longitud > maximo) {
      errores.push({ campo, motivo: `Debe tener entre ${minimo} y ${maximo} caracteres` });
    }
    if (valor.includes('\0')) errores.push({ campo, motivo: 'No debe contener caracteres nulos' });
  }

  if (!bloqueada) {
    if (!lecciones.some(({ id }) => String(id) === datos.leccionId)) {
      errores.push({ campo: 'leccionId', motivo: 'Selecciona una lección de la lista' });
    }
    if (!Object.hasOwn(tipos, datos.tipo)) errores.push({ campo: 'tipo', motivo: 'Selecciona Práctica o Quiz' });
    validarTexto('enunciado', datos.enunciado, 10, 300);

    if (datos.opciones.length < 3 || datos.opciones.length > 4) {
      errores.push({ campo: 'opciones', motivo: 'Debe haber entre 3 y 4 opciones' });
    }
    const vistas = new Set<string>();
    let correctas = 0;
    for (const [indice, { texto, esCorrecta }] of datos.opciones.entries()) {
      const campo = `opciones.${indice}.texto`;
      validarTexto(campo, texto, 1, 150);
      const normalizado = texto.toLowerCase().replace(/\s/gu, '').normalize('NFC');
      if (normalizado && vistas.has(normalizado)) errores.push({ campo, motivo: 'La opción está repetida' });
      vistas.add(normalizado);
      if (esCorrecta) correctas += 1;
    }
    if (correctas !== 1) errores.push({ campo: 'opciones', motivo: 'Debe haber exactamente una opción correcta' });
    validarTexto('explicacion', datos.explicacion, 10, 500);
    validarTexto('fuente', datos.fuente, 3, 200);
  }

  if (!Object.hasOwn(estados, datos.estado)) errores.push({ campo: 'estado', motivo: 'Selecciona un estado de la lista' });
  const orden = datos.orden.trim();
  if (!/^\d+$/.test(orden) || Number(orden) < 1 || Number(orden) > 999) {
    errores.push({ campo: 'orden', motivo: 'Ingresa un número entero de 1 a 999' });
  }
  return errores;
}

export function prepararPregunta({ estado, orden, ...contenido }: DatosFormulario, bloqueada: boolean) {
  const cambios = { estado, orden: Number(orden) };
  if (bloqueada) return cambios;
  return {
    ...cambios,
    ...contenido,
    leccionId: Number(contenido.leccionId),
    enunciado: contenido.enunciado.trim(),
    explicacion: contenido.explicacion.trim(),
    fuente: contenido.fuente.trim(),
    opciones: contenido.opciones.map(({ texto, esCorrecta }) => ({ texto: texto.trim(), esCorrecta })),
  };
}
