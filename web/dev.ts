import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import '../api/src/index.ts';

try {
  const vite = await createServer({ root: fileURLToPath(new URL('.', import.meta.url)) });
  await vite.listen();
  vite.printUrls();
} catch (error) {
  console.error('No se pudo iniciar la web.', error);
  process.exit(1);
}
