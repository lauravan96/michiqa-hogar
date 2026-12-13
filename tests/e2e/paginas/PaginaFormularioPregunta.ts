import type { Page } from '@playwright/test';
import type { DatosPregunta } from '../../data/preguntas.ts';

export class PaginaFormularioPregunta {
  constructor(private readonly pagina: Page) {}

  async completar(datos: DatosPregunta) {
    const cantidad = datos.opciones.length;
    if (cantidad !== 3 && cantidad !== 4) {
      throw new Error(`El formulario admite 3 o 4 opciones. Se recibieron ${cantidad}.`);
    }
    await this.pagina.getByLabel('Lección', { exact: true }).selectOption(String(datos.leccionId));
    await this.pagina.getByLabel('Tipo', { exact: true }).selectOption(datos.tipo);
    await this.pagina.getByLabel('Enunciado', { exact: true }).fill(datos.enunciado);
    if (cantidad === 4) {
      await this.pagina.getByRole('button', { name: 'Agregar opción' }).click();
    }
    for (const [indice, opcion] of datos.opciones.entries()) {
      const numero = indice + 1;
      await this.pagina.getByTestId(`campo-opcion-${numero}`).fill(opcion.texto);
      if (opcion.esCorrecta) await this.pagina.getByTestId(`campo-correcta-${numero}`).check();
    }
    await this.pagina.getByLabel('Explicación', { exact: true }).fill(datos.explicacion);
    await this.pagina.getByLabel('Fuente', { exact: true }).fill(datos.fuente);
    await this.pagina.getByLabel('Estado', { exact: true }).selectOption(datos.estado);
    await this.pagina.getByLabel('Orden', { exact: true }).fill(String(datos.orden));
  }

  guardar() {
    return this.pagina.getByRole('button', { name: 'Guardar pregunta' }).click();
  }
}
