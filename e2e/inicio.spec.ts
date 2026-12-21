import { expect, test } from '@playwright/test';

test('la portada en español carga y enlaza al laboratorio', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('a[href$="/laboratorio/"]').first()).toBeVisible();
});

test('el índice del laboratorio muestra sus demos', async ({ page }) => {
  await page.goto('laboratorio/');
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('main a[href*="/laboratorio/"]').first()).toBeVisible();
});
