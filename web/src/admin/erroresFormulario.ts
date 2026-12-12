import type { CampoInvalido } from './api.ts';

export type Errores = Partial<Record<string, string[]>>;

export function agruparErrores(campos: CampoInvalido[]): Errores {
  const grupos: Errores = Object.create(null);
  for (const { campo, motivo } of campos) {
    (grupos[campo] ??= []).push(motivo);
  }
  return grupos;
}

export function idError(campo: string) {
  if (campo === 'leccionId') return 'error-leccion';
  const opcion = /^opciones\.([0-3])\.(texto|esCorrecta)$/.exec(campo);
  if (opcion) {
    const control = opcion[2] === 'texto' ? 'opcion' : 'correcta';
    return `error-${control}-${Number(opcion[1]) + 1}`;
  }
  return `error-${campo}`;
}

export function asociarError(errores: Errores, ...campos: string[]) {
  const ids = campos.filter((campo) => errores[campo]).map(idError);
  return {
    'aria-invalid': ids.length ? true : undefined,
    'aria-describedby': ids.length ? ids.join(' ') : undefined,
  } as const;
}
