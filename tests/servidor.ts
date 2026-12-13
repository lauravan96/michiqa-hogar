import { execFile, fork, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempDisposable } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { FullConfig } from '@playwright/test';

async function direccionOcupada(puerto: number, host: '::' | '127.0.0.1'): Promise<boolean> {
  const sonda = createServer();
  try {
    await once(sonda.listen({ port: puerto, host, ipv6Only: host === '::' }), 'listening');
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'EADDRINUSE') return true;
    if (host === '::' && (code === 'EAFNOSUPPORT' || code === 'EADDRNOTAVAIL')) return false;
    throw error;
  }
  await new Promise<void>((resolve, reject) => {
    sonda.close((error) => error ? reject(error) : resolve());
  });
  return false;
}

async function puertoOcupado(puerto: number): Promise<boolean> {
  return await direccionOcupada(puerto, '::') || await direccionOcupada(puerto, '127.0.0.1');
}

async function comprobarPuertos(): Promise<void> {
  const puertos = [3001, 5173];
  const ocupados = await Promise.all(puertos.map(puertoOcupado));
  const liberar = puertos.filter((_puerto, indice) => ocupados[indice]);
  if (liberar.length) throw new Error(`Libera los puertos ocupados antes de ejecutar las pruebas: ${liberar.join(', ')}.`);
}

async function idsQuiz(baseURL: string): Promise<number[]> {
  const respuesta = await fetch(new URL('/api/quiz', baseURL), { signal: AbortSignal.timeout(5_000) });
  if (!respuesta.ok) {
    await respuesta.body?.cancel();
    throw new Error(`No se pudo comprobar el quiz público: HTTP ${respuesta.status}.`);
  }
  const quiz: { disponible: boolean; preguntas: { id: number }[] } = await respuesta.json();
  const ids = quiz.preguntas.map(({ id }) => id);
  if (!quiz.disponible || ids.length !== 5 || new Set(ids).size !== 5) {
    throw new Error(`El quiz público debe tener cinco preguntas distintas. IDs recibidos: ${ids.join(', ')}.`);
  }
  return ids;
}

async function cerrarServidor(servidor: ChildProcess, salida: Promise<[number | null, NodeJS.Signals | null]>) {
  // La desconexión activa cierre.ts también en Windows, donde Playwright omite SIGTERM.
  if (servidor.connected) servidor.disconnect();
  let limite: NodeJS.Timeout | undefined;
  try {
    const resultado = await Promise.race([
      salida,
      new Promise<null>((resolve) => { limite = setTimeout(() => resolve(null), 10_000); }),
    ]);
    if (resultado === null) {
      servidor.kill('SIGKILL');
      await salida;
      throw new Error('El servidor de pruebas excedió el plazo de cierre por IPC y se cerró con SIGKILL.');
    }
    const [codigo, senal] = resultado;
    if (codigo !== 0) throw new Error(`El servidor de pruebas terminó con ${senal ?? `código ${codigo}`}.`);
  } finally {
    clearTimeout(limite);
  }
}

export default async function prepararServidor(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('Falta la URL del servidor de pruebas.');
  await comprobarPuertos();

  const temporal = await mkdtempDisposable(join(tmpdir(), 'michiqa-playwright-'));
  let cerrar: (() => Promise<void>) | undefined;
  async function finalizar(errores: unknown[] = []) {
    try {
      await cerrar?.();
    } catch (error) {
      errores.push(error);
    } finally {
      try {
        await temporal.remove();
      } catch (error) {
        errores.push(error);
      }
    }
    if (errores.length > 1) {
      const detalles = errores.map(String).join('\n');
      throw new AggregateError(errores, `Ocurrieron varios errores al finalizar las pruebas.\n${detalles}`);
    }
    if (errores.length === 1) throw errores[0];
    console.log('Servidor de pruebas cerrado y base temporal eliminada.');
  }

  let originales: number[];
  try {
    const ruta = join(temporal.path, 'pruebas.db');
    const entorno = {
      // Vite omite sus archivos de entorno en pruebas. PORT también evita el loadEnv de vite.config.ts.
      PORT: '3001',
      DB_PATH: ruta,
      MICHIQA_DB_PRUEBAS: ruta,
      JWT_SECRET: randomBytes(32).toString('hex'),
      ADMIN_USUARIO: `qa-${randomUUID()}`,
      ADMIN_CONTRASENA: randomUUID(),
    };
    const raiz = new URL('../', import.meta.url);
    const opciones = {
      cwd: fileURLToPath(raiz),
      env: { ...process.env, ...entorno },
    };
    await promisify(execFile)(process.execPath, [fileURLToPath(new URL('api/src/db/reset.ts', raiz))], opciones);
    await comprobarPuertos();
    const servidor = fork(fileURLToPath(new URL('web/dev.ts', raiz)), {
      ...opciones,
      execArgv: [],
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    // Con stdio heredado, exit confirma que liberó los puertos aunque Windows no emita close.
    const salida = once(servidor, 'exit') as Promise<[number | null, NodeJS.Signals | null]>;
    cerrar = () => cerrarServidor(servidor, salida);
    const [mensaje] = await Promise.race([
      once(servidor, 'message', { signal: AbortSignal.timeout(60_000) }),
      salida.then(() => { throw new Error('El servidor de pruebas terminó antes de iniciar.'); }),
    ]);
    if (mensaje !== 'listo') throw new Error('El servidor de pruebas no confirmó su inicio.');
    originales = await idsQuiz(baseURL);
    Object.assign(process.env, entorno);
  } catch (error) {
    return finalizar([error]);
  }

  return async () => {
    const errores: unknown[] = [];
    try {
      const finales = await idsQuiz(baseURL);
      if (!originales.every((id, indice) => id === finales[indice])) {
        throw new Error(`El quiz cambió durante la suite. Esperado: ${originales.join(', ')}. Recibido: ${finales.join(', ')}.`);
      }
      console.log(`Quiz restaurado: ${finales.join(', ')}.`);
    } catch (error) {
      errores.push(error);
    } finally {
      await finalizar(errores);
    }
  };
}
