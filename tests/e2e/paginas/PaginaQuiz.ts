import type { Page } from '@playwright/test';

export class PaginaQuiz {
  constructor(private readonly pagina: Page) {}

  get preguntas() {
    return this.pagina.getByRole('heading', { level: 2, name: 'Preguntas', exact: true });
  }

  get resumen() {
    return this.pagina.getByRole('heading', { level: 2, name: 'Resumen de respuestas', exact: true });
  }

  get resultado() {
    return this.pagina.getByRole('heading', { level: 2, name: 'Resultado del quiz', exact: true });
  }

  get puntaje() {
    return this.pagina.getByTestId('resultado-puntaje');
  }

  get estado() {
    return this.pagina.getByTestId('resultado-estado');
  }

  get errorEnvio() {
    return this.pagina.getByTestId('quiz-error');
  }

  abrir() {
    return this.pagina.goto('/quiz');
  }

  pregunta(id: number) {
    return this.pagina.getByTestId(`quiz-pregunta-${id}`);
  }

  opcion(id: number) {
    return this.pagina.getByTestId(`quiz-opcion-${id}`);
  }

  respuestaEnResumen(id: number, texto: string) {
    return this.pagina.getByTestId(`resumen-item-${id}`).getByText(texto, { exact: true });
  }

  sinResponderEnResumen(id: number) {
    return this.pagina.getByTestId(`resumen-sin-responder-${id}`);
  }

  errorDePregunta(id: number) {
    return this.pregunta(id).getByText('Sin responder. Elige una opción.', { exact: true });
  }

  retroalimentacionDe(id: number) {
    return this.pagina.getByTestId(`retro-${id}`);
  }

  parrafoDeRetroalimentacion(id: number, texto: string) {
    return this.retroalimentacionDe(id).getByText(texto, { exact: true });
  }

  async responder(respuestas: readonly { opcionId: number }[]) {
    for (const { opcionId } of respuestas) await this.opcion(opcionId).check();
  }

  revisar() {
    return this.pagina.getByRole('button', { name: 'Revisar respuestas' }).click();
  }

  enviar() {
    return this.pagina.getByRole('button', { name: 'Enviar', exact: true }).click();
  }
}
