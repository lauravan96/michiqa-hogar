import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

export async function analizarAccesibilidad(page: Page, info: TestInfo) {
  const resultado = await new AxeBuilder({ page })
    .options({ resultTypes: ['violations', 'incomplete', 'passes'] })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  await info.attach('axe.json', {
    body: JSON.stringify(resultado, null, 2),
    contentType: 'application/json',
  });

  const resultadosAnotados = [
    ['axe:violation', resultado.violations.filter(({ impact }) => impact === 'moderate' || impact === 'minor')],
    ['axe:incomplete', resultado.incomplete],
  ] as const;
  for (const [tipo, resultados] of resultadosAnotados) {
    for (const { id, impact, nodes } of resultados) {
      const selectores = nodes.map(({ target }) => JSON.stringify(target)).join(', ');
      info.annotations.push({
        type: tipo,
        description: `${id} · impacto ${impact ?? 'sin definir'} · ${nodes.length} nodos · selectores ${selectores || 'ninguno'}`,
      });
    }
  }

  return resultado.violations
    .filter(({ impact }) => impact == null || impact === 'critical' || impact === 'serious')
    .map(({ id, impact, nodes }) => ({
      pagina: resultado.url,
      regla: id,
      impacto: impact ?? 'sin definir',
      nodos: nodes.map(({ target, html }) => ({ selector: target, html })),
    }));
}
