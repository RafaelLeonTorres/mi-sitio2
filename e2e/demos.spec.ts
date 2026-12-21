import { expect, test } from '@playwright/test';

test('Arquitecturas: el primer paso muestra "Paso 1 de"', async ({ page }) => {
  await page.goto('laboratorio/arquitecturas/');
  await page.locator('[data-action="next"]:visible').first().click();
  await expect(page.locator('.arch-step-label:visible').first()).toContainText('Paso 1 de');
});

test('API REST: la operación GET /api/products responde 200', async ({ page }) => {
  await page.goto('laboratorio/api-rest/');
  const op = page.locator('li.api-op[data-method="GET"][data-path="/api/products"]');
  const details = op.locator('details');
  if ((await details.count()) > 0 && (await details.getAttribute('open')) === null) {
    await op.locator('summary').click();
  }
  await op.locator('form.api-form button[type="submit"]').click();
  await expect(op.locator('.api-response-status')).toContainText('200');
});

test('Lab SQL: cambiar de pestaña muestra otra pregunta', async ({ page }) => {
  await page.goto('laboratorio/sql/');
  await expect(page.locator('.sql-tabs')).toBeVisible();
  const question = page.locator('.sql-scenario:not([hidden]) .sql-question').first();
  const primera = await question.innerText();
  await page.locator('.sql-tabs [role="tab"]').nth(1).click();
  await expect(page.locator('.sql-scenario:not([hidden]) .sql-question').first()).not.toHaveText(
    primera,
  );
});

test('Catálogo de retos: el filtro de C# muestra 35 de 85', async ({ page }) => {
  await page.goto('laboratorio/retos/');
  await page.locator('label:has(input[name="language"][value="csharp"])').click();
  await expect(page.locator('.ch-showing')).toContainText('35 de 85');
});

test('Reto de SQL pedidos-por-cliente: se evalúa sin error', async ({ page }) => {
  await page.goto('laboratorio/retos/pedidos-por-cliente/');
  await page.locator('.ch-run').click();
  await expect(page.locator('.ch-verdict')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.ch-error')).toHaveCount(0);
});

test('Retos de C# con prelude y harness por idioma', async ({ page }) => {
  await test.step('versión en español', async () => {
    await page.goto('laboratorio/retos/estrategia-de-envio/');
    await page.locator('.ch-run').click();
    await expect(page.locator('.ch-verdict')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.ch-error')).toHaveCount(0);
  });
  await test.step('versión en inglés', async () => {
    await page.goto('en/lab/challenges/shipping-strategy/');
    await page.locator('.ch-run').click();
    await expect(page.locator('.ch-verdict')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.ch-error')).toHaveCount(0);
  });
});

test('Playground de C#: el código inicial imprime "Listo."', async ({ page }) => {
  await page.goto('laboratorio/retos/playground-csharp/');
  await page.locator('.ch-run').click();
  await expect(page.locator('.ch-results .ch-value')).toContainText('Listo.', { timeout: 60_000 });
});
