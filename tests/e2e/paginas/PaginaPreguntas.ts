import type { Page } from '@playwright/test';

export class PaginaPreguntas {
  constructor(private readonly pagina: Page) {}

  get titulo() {
    return this.pagina.getByRole('heading', { level: 1, name: 'Preguntas', exact: true });
  }

  get mensaje() {
    return this.pagina.getByRole('status').and(this.pagina.getByTestId('mensaje-estado'));
  }

  nueva() {
    return this.pagina.getByRole('link', { name: 'Nueva pregunta' }).click();
  }

  enunciadoDe(id: number, texto: string) {
    return this.fila(id).getByRole('rowheader', { name: texto });
  }

  estadoDe(id: number, estado: string) {
    return this.fila(id).getByRole('cell', { name: estado, exact: true });
  }

  private fila(id: number) {
    return this.pagina.getByTestId(`pregunta-fila-${id}`);
  }
}
