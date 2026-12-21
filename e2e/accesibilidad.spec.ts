import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Rutas del sitio revisadas con axe, en español e inglés, en tema claro y oscuro.
const PAGES = [
  './',
  'en/',
  'laboratorio/',
  'en/lab/',
  'laboratorio/arquitecturas/',
  'laboratorio/api-rest/',
  'laboratorio/sql/',
  'laboratorio/retos/',
  'laboratorio/retos/pedidos-por-cliente/',
  'laboratorio/retos/estrategia-de-envio/',
  'laboratorio/retos/playground-sql/',
  'laboratorio/retos/playground-csharp/',
  'laboratorio/retos/entrevista/',
  'en/lab/challenges/',
  'en/lab/challenges/shipping-strategy/',
  'en/lab/architectures/',
  'en/lab/rest-api/',
  'en/lab/sql/',
];

for (const theme of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`axe, ${theme}: ${path}`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('tema', t), theme);
      await page.goto(path);
      await page.waitForLoadState('load');
      await page.waitForTimeout(1000);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const serious = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map(
          (v) =>
            `${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(' | ')}`,
        );
      expect(serious).toEqual([]);
    });
  }
}
