// @ts-check
// Dibuja la imagen que se ve al compartir el artículo de cada proyecto terminado (Open Graph, 1200 × 630),
// en los dos idiomas: assets/img/blog/<proyecto>/og-<idioma>.png. Toma de _data/projects.yml el nombre, la
// frase corta (tagline), las tecnologías y la imagen de la tarjeta, arma una página y le toma la foto con
// Microsoft Edge o Chrome sin ventana (si no está en su lugar de siempre, su ruta va en BROWSER). Después,
// cada artículo apunta a la suya con `image:` en el front matter.
//
//   npm run og [-- Cronista ...]     (por omisión, todos los proyectos terminados)

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @typedef {'es' | 'en'} Lang */
/** @typedef {{ summary?: string, tagline?: string, image_alt?: string }} ProjectText */
/**
 * @typedef {{ name?: string, status?: string, post?: string, image?: string, stack?: string[],
 *   es?: ProjectText, en?: ProjectText }} Project
 */

/** @type {Record<Lang, string>} */
const eyebrow = { es: 'Cómo funciona', en: 'How it works' };

/** @type {Record<string, string>} */
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** @param {string} text */
const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => entities[c] ?? c);

/** @param {string} file una ruta dentro del sitio, como /assets/img/foto.jpg */
const fileUrl = (file) => pathToFileURL(path.join(root, file)).href;

/**
 * Una fuente del sitio (assets/fonts/) como URL `data:`: una página abierta desde un archivo no puede cargar
 * fuentes de otros archivos, pero sí las que trae adentro. Basta el subconjunto latin.
 * @param {string} name el archivo, sin carpeta
 */
const fontUrl = (name) =>
  `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets/fonts', name)).toString('base64')}`;

/**
 * La página que se fotografía: el nombre, la frase y las tecnologías a la izquierda, con la firma abajo, y
 * la imagen de la tarjeta a la derecha, enmarcada como en el sitio. Si el nombre no cabe, se achica.
 * @param {{ lang: Lang, name: string, tagline: string, stack: string[], image: string, site: string }} data
 */
export function ogPage({ lang, name, tagline, stack, image, site }) {
  const chips = stack
    .slice(0, 4)
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<style>
  @font-face {
    font-family: "Atkinson Hyperlegible Next"; font-weight: 200 800; font-display: block;
    src: url("${fontUrl('atkinson-hyperlegible-next-latin.woff2')}") format("woff2");
  }
  @font-face {
    font-family: "Atkinson Hyperlegible Mono"; font-weight: 200 800; font-display: block;
    src: url("${fontUrl('atkinson-hyperlegible-mono-latin.woff2')}") format("woff2");
  }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) 520px; gap: 48px;
    align-items: center; padding: 56px 64px; background: #f4f2fa; color: #1b1733;
    font-family: "Atkinson Hyperlegible Next", system-ui, sans-serif;
  }
  .text { display: flex; flex-direction: column; height: 100%; }
  .eyebrow { margin: 4px 0 0; font-size: 30px; font-weight: 600; color: #512bd4; }
  h1 { margin: 2px 0 20px; font-size: 88px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; white-space: nowrap; }
  h1 span { display: inline-block; }
  .tagline { margin: 0 0 26px; font-size: 30px; line-height: 1.3; color: #3d3854; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
  .chips li {
    padding: 6px 14px; border-radius: 999px; background: #e9e4fb; color: #3a1fb8;
    font-family: "Atkinson Hyperlegible Mono", monospace; font-size: 19px; font-weight: 600;
  }
  .author { display: flex; align-items: center; gap: 16px; margin: auto 0 0; font-size: 20px; color: #512bd4; }
  .author img { width: 60px; height: 60px; border: 3px solid #e1dbf7; border-radius: 50%; object-fit: cover; }
  .author b { display: block; font-size: 24px; color: #1b1733; }
  .shot { overflow: hidden; border: 2px solid #1b1733; border-radius: 16px; background: #fff; box-shadow: 14px 14px 0 #512bd4; }
  .bar { display: flex; gap: 8px; padding: 11px 14px; border-bottom: 2px solid #1b1733; }
  .bar i { width: 12px; height: 12px; border-radius: 50%; background: #d9d4ea; }
  .shot img { display: block; width: 100%; height: auto; }
</style>
</head>
<body>
<div class="text">
  <p class="eyebrow">${eyebrow[lang]}</p>
  <h1><span>${escapeHtml(name)}</span></h1>
  <p class="tagline">${escapeHtml(tagline)}</p>
  <ul class="chips">${chips}</ul>
  <p class="author"><img src="${fileUrl('/assets/img/rafael-leon.jpg')}" alt=""><span><b>Rafael León</b>${escapeHtml(site)}</span></p>
</div>
<div class="shot"><div class="bar"><i></i><i></i><i></i></div><img src="${fileUrl(image)}" alt=""></div>
<script>
  document.fonts.ready.then(() => {
    const title = document.querySelector('h1');
    const text = title.querySelector('span');
    let size = parseFloat(getComputedStyle(title).fontSize);
    while (text.offsetWidth > title.clientWidth && size > 40) title.style.fontSize = (size -= 2) + 'px';
  });
</script>
</body>
</html>
`;
}

/** Edge o Chrome: el de BROWSER o el primero que esté instalado en su lugar de siempre. */
function findBrowser() {
  const candidates = [
    process.env['BROWSER'],
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/microsoft-edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const browser = findBrowser();
  if (!browser) {
    console.error('No encontré Edge ni Chrome: da la ruta del navegador en BROWSER.');
    process.exit(2);
  }
  const config = YAML.parse(fs.readFileSync(path.join(root, '_config.yml'), 'utf8'));
  const site = `${new URL(config.url).host}${config.baseurl ?? ''}`;
  /** @type {Project[]} */
  const projects = YAML.parse(fs.readFileSync(path.join(root, '_data/projects.yml'), 'utf8'));
  const only = process.argv.slice(2).map((name) => name.toLowerCase());
  /** @type {Lang[]} */
  const langs = ['es', 'en'];
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-images-'));

  for (const project of projects) {
    if (project.status !== 'done' || !project.name || !project.image) continue;
    const slug = project.name.toLowerCase();
    if (only.length > 0 && !only.includes(slug)) continue;
    for (const lang of langs) {
      const tagline = project[lang]?.tagline;
      if (!tagline) {
        console.error(`${project.name}: falta ${lang}.tagline en _data/projects.yml`);
        process.exitCode = 1;
        continue;
      }
      const page = path.join(temp, `${slug}-${lang}.html`);
      const stack = project.stack ?? [];
      fs.writeFileSync(
        page,
        ogPage({ lang, name: project.name, tagline, stack, image: project.image, site }),
      );
      const image = `/assets/img/blog/${slug}/og-${lang}.png`;
      const out = path.join(root, image);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.rmSync(out, { force: true });
      const result = spawnSync(
        browser,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          '--force-device-scale-factor=1',
          '--window-size=1200,630',
          '--virtual-time-budget=8000',
          `--user-data-dir=${path.join(temp, 'perfil')}`,
          `--screenshot=${out}`,
          pathToFileURL(page).href,
        ],
        { encoding: 'utf8' },
      );
      if (!fs.existsSync(out)) {
        console.error(
          `${project.name} (${lang}): el navegador no dejó la imagen.\n${result.stderr}`,
        );
        process.exitCode = 1;
        continue;
      }
      console.log(`${project.name} (${lang}): image: ${image}`);
    }
  }
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
