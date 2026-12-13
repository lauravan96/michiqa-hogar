import { randomUUID } from 'node:crypto';

const opciones = [
  { texto: 'Sí', esCorrecta: true },
  { texto: 'No', esCorrecta: false },
  { texto: 'Tal vez', esCorrecta: false },
];

const base = {
  leccionId: 1,
  tipo: 'quiz',
  opciones,
  explicacion: 'Explicación de la pregunta de prueba',
  fuente: 'Fuente ficticia',
  estado: 'borrador',
  orden: 123,
};

export type DatosPregunta = typeof base & { enunciado: string };

export function preguntaPrueba(cambios: Partial<DatosPregunta> = {}): DatosPregunta {
  return { ...base, enunciado: `Pregunta de prueba ${randomUUID()}`, ...cambios };
}

export const limitesPregunta: {
  caso: string;
  cambios: Partial<DatosPregunta>;
  error?: { campo: string; motivo: string };
  guardado?: Partial<DatosPregunta>;
}[] = [
  { caso: 'R1 · 10 caracteres tras trim', cambios: { enunciado: '  0123456789  ' }, guardado: { enunciado: '0123456789' } },
  { caso: 'R1 · 9 caracteres tras trim', cambios: { enunciado: '  012345678  ' }, error: { campo: 'enunciado', motivo: 'Debe tener entre 10 y 300 caracteres' } },
  { caso: 'R1 · enunciado con solo espacios', cambios: { enunciado: ' '.repeat(10) }, error: { campo: 'enunciado', motivo: 'Debe tener entre 10 y 300 caracteres' } },
  { caso: 'R1 · enunciado de 300 caracteres', cambios: { enunciado: 'x'.repeat(300) } },
  { caso: 'R1 · enunciado de 301 caracteres', cambios: { enunciado: 'x'.repeat(301) }, error: { campo: 'enunciado', motivo: 'Debe tener entre 10 y 300 caracteres' } },
  { caso: 'R1 · explicación de 10 caracteres', cambios: { explicacion: 'á'.repeat(10) } },
  { caso: 'R1 · explicación de 9 caracteres', cambios: { explicacion: 'á'.repeat(9) }, error: { campo: 'explicacion', motivo: 'Debe tener entre 10 y 500 caracteres' } },
  { caso: 'R1 · explicación de 500 caracteres', cambios: { explicacion: 'á'.repeat(500) } },
  { caso: 'R1 · explicación de 501 caracteres', cambios: { explicacion: 'á'.repeat(501) }, error: { campo: 'explicacion', motivo: 'Debe tener entre 10 y 500 caracteres' } },
  { caso: 'R1 · explicación con solo espacios', cambios: { explicacion: ' '.repeat(10) }, error: { campo: 'explicacion', motivo: 'Debe tener entre 10 y 500 caracteres' } },
  { caso: 'HU-03 · tres opciones y una correcta', cambios: { opciones } },
  { caso: 'R2 · duplicado con mayúsculas y espacios', cambios: { opciones: [...opciones, { texto: ' s Í ', esCorrecta: false }] }, error: { campo: 'opciones.3.texto', motivo: 'La opción está repetida' } },
  { caso: 'R3 · fuente de 3 caracteres tras trim', cambios: { fuente: '  ABC  ' }, guardado: { fuente: 'ABC' } },
  { caso: 'R3 · fuente de 2 caracteres', cambios: { fuente: 'AB' }, error: { campo: 'fuente', motivo: 'Debe tener entre 3 y 200 caracteres' } },
  { caso: 'R3 · fuente de 200 caracteres', cambios: { fuente: 'x'.repeat(200) } },
  { caso: 'R3 · fuente de 201 caracteres', cambios: { fuente: 'x'.repeat(201) }, error: { campo: 'fuente', motivo: 'Debe tener entre 3 y 200 caracteres' } },
  { caso: 'R1 / R3 · fuente con solo espacios', cambios: { fuente: '   ' }, error: { campo: 'fuente', motivo: 'Debe tener entre 3 y 200 caracteres' } },
  { caso: 'R4 · orden 1', cambios: { orden: 1 } },
  { caso: 'R4 · orden 0', cambios: { orden: 0 }, error: { campo: 'orden', motivo: 'Debe ser mayor o igual a 1' } },
  { caso: 'R4 · orden 999', cambios: { orden: 999 } },
  { caso: 'R4 · orden 1000', cambios: { orden: 1000 }, error: { campo: 'orden', motivo: 'Debe ser menor o igual a 999' } },
  { caso: 'R4 · orden decimal', cambios: { orden: 1.5 }, error: { campo: 'orden', motivo: 'Debe ser un número entero' } },
  { caso: 'R7 · tipo practica', cambios: { tipo: 'practica' } },
  { caso: 'R7 · tipo fuera del catálogo', cambios: { tipo: 'otro' }, error: { campo: 'tipo', motivo: 'Debe ser practica o quiz' } },
  { caso: 'HU-03 · lección inexistente', cambios: { leccionId: Number.MAX_SAFE_INTEGER }, error: { campo: 'leccionId', motivo: 'La lección no existe' } },
  { caso: 'HU-03 · estado fuera del catálogo', cambios: { estado: 'otro' }, error: { campo: 'estado', motivo: 'Debe ser borrador o publicada' } },
  { caso: 'R8 · opción de 150 caracteres', cambios: { opciones: [...opciones, { texto: 'x'.repeat(150), esCorrecta: false }] } },
  { caso: 'R8 · opción de 151 caracteres', cambios: { opciones: [...opciones, { texto: 'x'.repeat(151), esCorrecta: false }] }, error: { campo: 'opciones.3.texto', motivo: 'Debe tener entre 1 y 150 caracteres' } },
  { caso: 'R1 · opción con solo espacios', cambios: { opciones: [...opciones, { texto: '   ', esCorrecta: false }] }, error: { campo: 'opciones.3.texto', motivo: 'Debe tener entre 1 y 150 caracteres' } },
  { caso: 'HU-03 · dos opciones', cambios: { opciones: opciones.slice(0, 2) }, error: { campo: 'opciones', motivo: 'Debe haber entre 3 y 4 opciones' } },
  { caso: 'HU-03 · cinco opciones', cambios: { opciones: [...opciones, { texto: 'Cuarta', esCorrecta: false }, { texto: 'Quinta', esCorrecta: false }] }, error: { campo: 'opciones', motivo: 'Debe haber entre 3 y 4 opciones' } },
  { caso: 'HU-03 · ninguna opción correcta', cambios: { opciones: opciones.map(({ texto }) => ({ texto, esCorrecta: false })) }, error: { campo: 'opciones', motivo: 'Debe haber exactamente una opción correcta' } },
  { caso: 'HU-03 · dos opciones correctas', cambios: { opciones: opciones.map(({ texto }, i) => ({ texto, esCorrecta: i < 2 })) }, error: { campo: 'opciones', motivo: 'Debe haber exactamente una opción correcta' } },
];
