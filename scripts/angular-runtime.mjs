// @ts-check
// Publica lo que descarga la vista previa del curso de Angular en assets/labs/angular/:
//   sandbox.js   Angular 22 (en modo desarrollo, con sus mensajes NG completos), RxJS y el arnés del
//                curso, en un solo archivo que cada iframe recibe de la lección;
//   ts-lib.json  las bibliotecas de TypeScript para revisar los tipos de los ejercicios de TypeScript;
//   LICENSES.txt los avisos de licencia de lo que se redistribuye (también TypeScript, que va en el
//                worker del curso).
// GitHub Pages comprime el JavaScript y el JSON al servirlos, así que no se comprimen aquí.
//
//   node scripts/angular-runtime.mjs   (también lo hace npm run build)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as esbuild from 'esbuild';
import { typescriptLibs } from './angular-lib.mjs';
import { ANGULAR_BUDGETS } from './budget.mjs';

const OUT_DIR = 'assets/labs/angular';

/** Los paquetes que van dentro de sandbox.js o del worker, con sus licencias. */
const LICENSED = [
  '@angular/common',
  '@angular/compiler',
  '@angular/core',
  '@angular/forms',
  '@angular/platform-browser',
  '@angular/router',
  'rxjs',
  'tslib',
  'typescript6',
];

/** @param {number} bytes */
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;

function licenses() {
  return LICENSED.map((name) => {
    const folder = `node_modules/${name}`;
    const info = JSON.parse(readFileSync(`${folder}/package.json`, 'utf8'));
    let text = '';
    for (const file of ['LICENSE', 'LICENSE.txt', 'LICENSE.md']) {
      try {
        text = readFileSync(`${folder}/${file}`, 'utf8');
        break;
      } catch {
        // Algunos paquetes (los de Angular) solo declaran la licencia en su package.json.
      }
    }
    return `${info.name} ${info.version} — ${info.license}\n${text.trim()}\n`;
  }).join('\n----------------------------------------\n\n');
}

/** Construye los archivos; devuelve si caben en sus presupuestos. */
export async function publishAngular() {
  mkdirSync(OUT_DIR, { recursive: true });
  await esbuild.build({
    entryPoints: ['labs/course/engines/angular/runtime/main.ts'],
    outfile: `${OUT_DIR}/sandbox.js`,
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: true,
    // Los errores de Angular nombran sus clases (HttpClient, Router): sin esto saldrían minificadas.
    keepNames: true,
    legalComments: 'none',
    logLevel: 'warning',
  });
  writeFileSync(`${OUT_DIR}/ts-lib.json`, JSON.stringify(typescriptLibs()));
  writeFileSync(`${OUT_DIR}/LICENSES.txt`, licenses());

  let fits = true;
  for (const [name, limit] of Object.entries(ANGULAR_BUDGETS)) {
    const bytes = gzipSync(readFileSync(`${OUT_DIR}/${name}`)).length;
    console.log(`Angular, ${name}: ${kb(bytes)} comprimido`);
    if (bytes > limit) {
      console.error(`${name} pasa de su presupuesto: ${kb(bytes)} de ${kb(limit)}.`);
      fits = false;
    }
  }
  return fits;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!(await publishAngular())) process.exit(1);
}
