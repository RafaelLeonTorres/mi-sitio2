import { expect, test } from '@playwright/test';

// Con el navegador en inglés, las páginas en español muestran el aviso de idioma.
test.use({ locale: 'en-US' });

const SIZES = [
  { name: 'escritorio', width: 1350, height: 940 },
  { name: 'móvil', width: 412, height: 823 },
];

// Lo que indica que la demo ya se montó.
const READY: Record<string, string> = {
  'laboratorio/sql/': '.sql-app[data-enhanced]',
  'laboratorio/retos/': '.ch-filters:not([hidden])',
};

for (const path of ['laboratorio/sql/', 'laboratorio/retos/']) {
  for (const size of SIZES) {
    test(`CLS menor de 0.1: ${path} (${size.name})`, async ({ page }) => {
      // CPU 4 veces más lenta, como PageSpeed en móvil, para que se note si algo se mueve.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(path);
      await expect(page.locator('#lang-banner')).toBeVisible();
      await page.locator(READY[path]!).waitFor();
      await page.waitForTimeout(1500);
      const cls = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let total = 0;
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries() as unknown as {
                value: number;
                hadRecentInput: boolean;
              }[]) {
                if (!entry.hadRecentInput) total += entry.value;
              }
            }).observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => resolve(total), 300);
          }),
      );
      expect(cls).toBeLessThan(0.1);
    });
  }
}
