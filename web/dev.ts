import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { cerrarHttp, registrarCierre } from '../api/src/cierre.ts';
import { iniciarApi } from '../api/src/index.ts';

async function iniciarDesarrollo(): Promise<() => Promise<void>> {
  const cerrarApi = await iniciarApi();
  const web = createServer();
  let vite: ViteDevServer | undefined;

  try {
    // En modo middleware, Vite deja que este proceso coordine el cierre por señales.
    const servidorVite = await createViteServer({
      root: fileURLToPath(new URL('.', import.meta.url)),
      envDir: process.env.MICHIQA_DB_PRUEBAS ? false : undefined,
      server: { middlewareMode: { server: web }, hmr: { server: web } },
    });
    vite = servidorVite;
    web.on('request', servidorVite.middlewares);
    const { host, port } = servidorVite.config.server;
    const nombreHost = typeof host === 'string' ? host : 'localhost';
    web.listen(port, nombreHost);
    await once(web, 'listening');
    console.log(`Web disponible en http://${nombreHost}:${port}`);

    return async () => {
      try {
        await Promise.all([cerrarHttp(web), servidorVite.close()]);
      } finally {
        await cerrarApi();
      }
    };
  } catch (error) {
    try {
      await vite?.close();
    } finally {
      await cerrarApi();
    }
    throw error;
  }
}

const inicio = iniciarDesarrollo();
registrarCierre(inicio);
try {
  await inicio;
  if (process.connected) process.send?.('listo');
} catch (error) {
  console.error('No se pudo iniciar la web.', error);
  process.exit(1);
}
