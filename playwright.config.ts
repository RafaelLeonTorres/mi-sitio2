import { defineConfig, devices } from '@playwright/test';

// Las pruebas de extremo a extremo corren contra el sitio local de Jekyll, que levanta Playwright
// (antes compila las demos), o, con E2E_BASE_URL, contra otro sitio, por ejemplo el publicado:
//   $env:E2E_BASE_URL = 'https://rafaelleontorres.github.io/mi-sitio2/'; npm run e2e
// Las rutas de las pruebas van sin "/" inicial (`page.goto('laboratorio/')`) para que cuelguen
// de /mi-sitio2/.
const external = process.env['E2E_BASE_URL'];
const baseURL = external ?? 'http://127.0.0.1:4010/mi-sitio2/';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/.results',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  // El primer arranque de Jekyll y de los motores (PGlite, .NET) puede pasar del tiempo límite.
  retries: 1,
  reporter: [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  use: { baseURL, locale: 'es-MX', trace: 'retain-on-failure' },
  projects: [{ name: 'escritorio', use: { ...devices['Desktop Chrome'] } }],
  ...(external
    ? {}
    : {
        webServer: {
          command: 'npm run build && bundle exec jekyll serve --port 4010 --no-watch',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 600_000,
        },
      }),
});
