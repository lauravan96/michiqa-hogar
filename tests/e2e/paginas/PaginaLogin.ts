import type { Page } from '@playwright/test';

export class PaginaLogin {
  constructor(private readonly pagina: Page) {}

  abrir() {
    return this.pagina.goto('/admin/login');
  }

  async ingresar({ usuario, contrasena }: { usuario: string; contrasena: string }) {
    await this.pagina.getByLabel('Usuario', { exact: true }).fill(usuario);
    await this.pagina.getByLabel('Contraseña', { exact: true }).fill(contrasena);
    await this.pagina.getByRole('button', { name: 'Ingresar' }).click();
  }
}
