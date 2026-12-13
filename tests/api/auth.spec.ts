import { expect } from '@playwright/test';
import jwt from 'jsonwebtoken';
import { credenciales, test, variablePrueba } from '../fixtures.ts';
import { esperarError, idInexistente } from './fixtures.ts';

test('API-05 · login válido, recorte de espacios y sesión de ocho horas', async ({ request }) => {
  const { usuario, contrasena } = credenciales();
  const respuesta = await request.post('/api/auth/login', {
    data: { usuario: `  ${usuario}  `, contrasena: `  ${contrasena}  ` },
  });
  expect(respuesta.status()).toBe(200);
  const acceso = await respuesta.json();
  const sesion = jwt.verify(acceso.token, variablePrueba('JWT_SECRET'), { algorithms: ['HS256'] });
  expect(sesion).toMatchObject({ sub: expect.stringMatching(/^\d+$/), iat: expect.any(Number), exp: expect.any(Number) });
  if (typeof sesion === 'string' || sesion.iat === undefined || sesion.exp === undefined) {
    throw new Error('El token de prueba debe indicar emisión y vencimiento.');
  }
  expect(sesion.exp - sesion.iat).toBe(8 * 60 * 60);
  expect(Date.parse(acceso.expiraEn)).toBe(sesion.exp * 1_000);
});

test('API-05 · contraseña incorrecta y usuario inexistente devuelven el mismo 401', async ({ request }) => {
  const { usuario } = credenciales();
  const contrasena = 'contraseña incorrecta';
  const incorrecta = await request.post('/api/auth/login', { data: { usuario, contrasena } });
  const inexistente = await request.post('/api/auth/login', { data: { usuario: `${usuario}-inexistente`, contrasena } });
  const cuerpo = await esperarError(incorrecta, 401, 'Usuario o contraseña incorrectos');
  expect(await esperarError(inexistente, 401)).toEqual(cuerpo);
  expect(await inexistente.text()).toBe(await incorrecta.text());
});

test('API-05 · credenciales con solo espacios devuelven 400 por campo', async ({ request }) => {
  const respuesta = await request.post('/api/auth/login', { data: { usuario: '  ', contrasena: '  ' } });
  const cuerpo = await esperarError(respuesta, 400);
  expect(cuerpo.error.campos).toEqual(expect.arrayContaining([
    { campo: 'usuario', motivo: 'Este campo es obligatorio' },
    { campo: 'contrasena', motivo: 'Este campo es obligatorio' },
  ]));
});

const rutasProtegidas = [
  ['GET', '/api/preguntas'],
  ['GET', `/api/preguntas/${idInexistente}`],
  ['POST', '/api/preguntas'],
  ['PUT', `/api/preguntas/${idInexistente}`],
  ['DELETE', `/api/preguntas/${idInexistente}`],
  ['GET', '/api/metricas'],
] as const;

for (const tipo of ['ausente', 'alterado', 'vencido'] as const) {
  test(`API-06 · token ${tipo} devuelve 401 en todas las rutas protegidas`, async ({ request }) => {
    let headers: Record<string, string> = {};
    if (tipo !== 'ausente') {
      const acceso = await request.post('/api/auth/login', { data: credenciales() });
      expect(acceso.status()).toBe(200);
      const { token }: { token: string } = await acceso.json();
      const secreto = variablePrueba('JWT_SECRET');
      const sesion = jwt.verify(token, secreto, { algorithms: ['HS256'] });
      if (typeof sesion === 'string' || !sesion.sub) throw new Error('El token de prueba debe identificar a su titular.');
      const [cabecera, datos, firma] = token.split('.');
      const credencial = tipo === 'alterado'
        ? `${cabecera}.${datos}.${firma[0] === 'A' ? 'B' : 'A'}${firma.slice(1)}`
        : jwt.sign({ sub: sesion.sub }, secreto, { algorithm: 'HS256', expiresIn: -60 });
      headers = { Authorization: `Bearer ${credencial}` };
    }
    for (const [method, ruta] of rutasProtegidas) {
      await test.step(`${method} ${ruta}`, async () => {
        await esperarError(await request.fetch(ruta, { method, headers }), 401);
      });
    }
  });
}
