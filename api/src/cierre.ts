import type { Server } from 'node:http';

export function cerrarHttp(servidor: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    servidor.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export function registrarCierre(inicio: Promise<() => Promise<void>>): void {
  let cerrando = false;

  async function cerrar() {
    if (cerrando) return;
    cerrando = true;
    const limite = setTimeout(() => {
      console.error('Los servicios no se cerraron en 5 segundos');
      process.exit(1);
    }, 5_000);
    let codigo = 0;
    try {
      const cerrarServicios = await inicio;
      await cerrarServicios();
    } catch (error) {
      console.error('No se pudieron cerrar los servicios', error);
      codigo = 1;
    } finally {
      clearTimeout(limite);
    }
    process.exit(codigo);
  }

  process.on('SIGTERM', cerrar);
  process.on('SIGINT', cerrar);
  if (process.connected) process.once('disconnect', cerrar);
}
