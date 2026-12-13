import type { Page } from '@playwright/test';

export class PaginaLeccion {
  constructor(private readonly pagina: Page) {}

  get titulo() {
    return this.pagina.getByTestId('leccion-titulo');
  }

  abrirLista() {
    return this.pagina.goto('/lecciones');
  }

  abrirDetalle(slug: string) {
    return this.pagina.getByTestId(`leccion-item-${slug}`).click();
  }
}
