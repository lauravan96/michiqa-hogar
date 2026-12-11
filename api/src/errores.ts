import type { ErrorRequestHandler, Response } from 'express';
import type { z } from './validacion.ts';

const codigos = {
  400: 'VALIDACION',
  401: 'NO_AUTORIZADO',
  404: 'NO_ENCONTRADO',
  409: 'CONFLICTO',
  500: 'ERROR_INTERNO',
} as const;

export type CampoInvalido = { campo: string; motivo: string };

export function camposInvalidos(error: z.ZodError): CampoInvalido[] {
  return error.issues.map(({ path, message }) => ({ campo: path.join('.') || 'cuerpo', motivo: message }));
}

export function responderError(
  res: Response,
  estado: keyof typeof codigos,
  mensaje: string,
  campos: CampoInvalido[] = [],
): void {
  res.status(estado).json({ error: { codigo: codigos[estado], mensaje, campos } });
}

function esErrorDelCliente(error: unknown): error is { status: number; type?: unknown } {
  return typeof error === 'object' && error !== null && 'status' in error &&
    typeof error.status === 'number' && error.status >= 400 && error.status < 500;
}

// Se instala justo después de express.json() para manejar errores del cuerpo.
export const responderErrorJson: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (!esErrorDelCliente(error)) {
    next(error);
    return;
  }

  const mensaje = error.type === 'entity.too.large' ? 'El cuerpo JSON supera el límite de 10 KB' : 'El cuerpo JSON no es válido';
  responderError(res, 400, mensaje);
};

export const responderErrorExpress: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (esErrorDelCliente(error)) {
    responderError(res, 400, 'La solicitud no es válida');
  } else {
    responderError(res, 500, 'Ocurrió un error inesperado');
  }
};
