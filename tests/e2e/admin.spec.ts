import { expect } from '@playwright/test';
import { preguntaPrueba } from '../data/preguntas.ts';
import { credenciales, test } from '../fixtures.ts';
import { PaginaFormularioPregunta } from './paginas/PaginaFormularioPregunta.ts';
import { PaginaLogin } from './paginas/PaginaLogin.ts';
import { PaginaPreguntas } from './paginas/PaginaPreguntas.ts';

test('E2E-06 · iniciar sesión y crear un borrador visible en la lista de preguntas', async ({ page }) => {
  const login = new PaginaLogin(page);
  const preguntas = new PaginaPreguntas(page);
  const formulario = new PaginaFormularioPregunta(page);
  const datos = preguntaPrueba();

  await login.abrir();
  await login.ingresar(credenciales());
  await expect(preguntas.titulo).toBeVisible();
  await preguntas.nueva();
  await formulario.completar(datos);

  const [creacion] = await Promise.all([
    page.waitForResponse((respuesta) => respuesta.request().method() === 'POST' && new URL(respuesta.url()).pathname === '/api/preguntas'),
    formulario.guardar(),
  ]);
  expect(creacion.status()).toBe(201);
  const { id }: { id: number } = await creacion.json();
  await expect(preguntas.mensaje).toHaveText('Pregunta creada');
  await expect(preguntas.enunciadoDe(id, datos.enunciado)).toBeVisible();
  await expect(preguntas.estadoDe(id, 'Borrador')).toBeVisible();
});
