import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { FullConfig } from '@playwright/test';

async function servidorDisponible(baseURL: string): Promise<boolean> {
  try {
    const respuesta = await fetch(new URL('/api/salud', baseURL), { signal: AbortSignal.timeout(1_000) });
    await respuesta.body?.cancel();
    return respuesta.ok;
  } catch {
    return false;
  }
}

export default async function prepararServidor(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('Falta la URL del servidor de pruebas.');

  if (await servidorDisponible(baseURL)) {
    if (process.env.CI) throw new Error(`Ya hay un servidor escuchando en ${baseURL}.`);
    return;
  }

  const raiz = new URL('../', import.meta.url);
  const servidor = fork(fileURLToPath(new URL('web/dev.ts', raiz)), {
    cwd: fileURLToPath(raiz),
    execArgv: [],
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  // Con stdio heredado, exit confirma que liberó los puertos aunque Windows no emita close.
  const salida = once(servidor, 'exit');

  async function cerrarServidor(): Promise<void> {
    // La desconexión activa cierre.ts también en Windows, donde Playwright omite SIGTERM.
    if (servidor.connected) servidor.disconnect();
    let limite: NodeJS.Timeout | undefined;
    try {
      const [codigo, senal] = await Promise.race([
        salida,
        new Promise<never>((_resolve, reject) => {
          limite = setTimeout(() => {
            servidor.kill('SIGKILL');
            reject(new Error('El servidor de pruebas excedió el plazo de cierre.'));
          }, 10_000);
        }),
      ]);
      if (codigo !== 0) throw new Error(`El servidor de pruebas terminó con ${senal ?? `código ${codigo}`}.`);
      console.log('Servidor de pruebas cerrado.');
    } finally {
      clearTimeout(limite);
    }
  }

  try {
    const [mensaje] = await Promise.race([
      once(servidor, 'message', { signal: AbortSignal.timeout(60_000) }),
      salida.then(() => { throw new Error('El servidor de pruebas terminó antes de iniciar.'); }),
    ]);
    if (mensaje !== 'listo') throw new Error('El servidor de pruebas no confirmó su inicio.');
  } catch (error) {
    await cerrarServidor().catch(() => {});
    throw error;
  }

  return cerrarServidor;
}
