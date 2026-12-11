import type { ErrorRequestHandler, Response } from 'express';

const codigos = {
  400: 'VALIDACION',
  404: 'NO_ENCONTRADO',
  409: 'CONFLICTO',
  500: 'ERROR_INTERNO',
} as const;

export type CampoInvalido = { campo: string; motivo: string };

export function responderError(
  res: Response,
  estado: keyof typeof codigos,
  mensaje: string,
  campos: CampoInvalido[] = [],
): void {
  res.status(estado).json({ error: { codigo: codigos[estado], mensaje, campos } });
}

// Se instala justo después de express.json() para manejar errores del cuerpo.
export const responderErrorJson: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (typeof error !== 'object' || error === null || !('status' in error) ||
      typeof error.status !== 'number' || error.status < 400 || error.status >= 500) {
    next(error);
    return;
  }

  const demasiadoGrande = 'type' in error && error.type === 'entity.too.large';
  const mensaje = demasiadoGrande ? 'El cuerpo JSON supera el límite de 10 KB.' : 'El cuerpo JSON no es válido.';
  responderError(res, 400, mensaje);
};

export const responderErrorInterno: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  responderError(res, 500, 'Ocurrió un error inesperado.');
};
