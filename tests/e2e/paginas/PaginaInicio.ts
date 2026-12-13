import type { Page } from '@playwright/test';

export class PaginaInicio {
  constructor(private readonly pagina: Page) {}

  get titulo() {
    return this.pagina.getByRole('heading', { level: 1, name: 'Michi Hogar Ibagué' });
  }

  abrir() {
    return this.pagina.goto('/');
  }
}
