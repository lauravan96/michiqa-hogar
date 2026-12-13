import { expect, test as base, type APIRequestContext } from '@playwright/test';
import { prepararLimpieza } from './utils/db.ts';

export function variablePrueba(nombre: 'ADMIN_USUARIO' | 'ADMIN_CONTRASENA' | 'JWT_SECRET') {
  const valor = process.env[nombre];
  if (!process.env.MICHIQA_DB_PRUEBAS || !valor) throw new Error(`Falta ${nombre} en el entorno de pruebas.`);
  return valor;
}

export function credenciales() {
  return { usuario: variablePrueba('ADMIN_USUARIO'), contrasena: variablePrueba('ADMIN_CONTRASENA') };
}

export const test = base.extend<{ baseAislada: void; admin: APIRequestContext }>({
  baseAislada: [async ({}, usar) => {
    const limpiar = prepararLimpieza();
    try {
      await usar();
    } finally {
      limpiar();
    }
  }, { auto: true }],
  admin: async ({ request, playwright }, usar) => {
    const acceso = await request.post('/api/auth/login', { data: credenciales() });
    expect(acceso.status()).toBe(200);
    const { token }: { token: string } = await acceso.json();
    const admin = await playwright.request.newContext({
      baseURL: new URL(acceso.url()).origin,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    try {
      await usar(admin);
    } finally {
      await admin.dispose();
    }
  },
});
