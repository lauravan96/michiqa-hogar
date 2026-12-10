import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const puertoApi = Number(process.env.PORT ?? loadEnv(mode, raiz, 'PORT').PORT) || 3001;

  return {
    esbuild: { jsx: 'automatic' },
    server: {
      host: 'localhost',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': `http://localhost:${puertoApi}`,
      },
    },
  };
});
