import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export const claveSesion = 'michiqa-admin-token';
export const sesionVencida = 'Tu sesión venció, inicia sesión de nuevo';
export const rutaLogin = '/admin/login';
export const rutaPreguntas = '/admin/preguntas';

export type CampoInvalido = { campo: string; motivo: string };
export type Leccion = { id: number; titulo: string };
export const tipos = { practica: 'Práctica', quiz: 'Quiz' };
export const estados = { borrador: 'Borrador', publicada: 'Publicada' };
export type ResumenPregunta = {
  id: number;
  leccionId: number;
  tipo: keyof typeof tipos;
  enunciado: string;
  estado: keyof typeof estados;
  orden: number;
  tieneIntentos: boolean;
};
export type DetallePregunta = ResumenPregunta & {
  explicacion: string;
  fuente: string;
  opciones: { id: number; texto: string; esCorrecta: boolean }[];
};

export class ErrorApi extends Error {
  constructor(readonly estado: number, mensaje: string, readonly campos: CampoInvalido[]) {
    super(mensaje);
  }
}

export async function leerRespuesta<T>(respuesta: Response): Promise<T> {
  if (!respuesta.ok) {
    const { error }: { error: { mensaje: string; campos: CampoInvalido[] } } = await respuesta.json();
    throw new ErrorApi(respuesta.status, error.mensaje, error.campos);
  }
  return respuesta.status === 204 ? undefined as T : respuesta.json();
}

export function usarApiAdmin() {
  const navegar = useNavigate();

  return useCallback(async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
    const token = sessionStorage.getItem(claveSesion);
    const headers = new Headers(opciones.headers);
    if (token && ruta !== '/api/lecciones') headers.set('Authorization', `Bearer ${token}`);
    if (opciones.body) headers.set('Content-Type', 'application/json');
    const respuesta = await fetch(ruta, { ...opciones, headers, cache: 'no-store' });
    if (respuesta.status === 401) {
      if (!opciones.signal?.aborted && sessionStorage.getItem(claveSesion) === token) {
        sessionStorage.removeItem(claveSesion);
        navegar(rutaLogin, { replace: true, state: { aviso: 'sesion-vencida' } });
      }
      throw new ErrorApi(401, sesionVencida, []);
    }
    return leerRespuesta<T>(respuesta);
  }, [navegar]);
}

type Consulta<T> =
  | { estado: 'cargando' }
  | { estado: 'error'; noEncontrada: boolean }
  | { estado: 'lista'; datos: T };

export function usarConsultaAdmin<T>(ruta: string | null) {
  const pedir = usarApiAdmin();
  const [consulta, actualizar] = useState<Consulta<T>>({ estado: 'cargando' });

  useEffect(() => {
    if (ruta === null) return;
    const url = ruta;
    const controlador = new AbortController();
    const { signal } = controlador;

    async function cargar() {
      try {
        const datos = await pedir<T>(url, { signal });
        if (!signal.aborted) actualizar({ estado: 'lista', datos });
      } catch (error) {
        if (!signal.aborted && !(error instanceof ErrorApi && error.estado === 401)) {
          actualizar({ estado: 'error', noEncontrada: error instanceof ErrorApi && error.estado === 404 });
        }
      }
    }

    void cargar();
    return () => controlador.abort();
  }, [pedir, ruta]);

  return consulta;
}
