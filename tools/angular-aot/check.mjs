// Compila con el compilador real de Angular (AOT y strictTemplates) la solución de cada ejercicio de
// componente del curso y cada ejemplo completo del texto, para que nada publicado falle en un proyecto
// real: el navegador del curso corre en JIT y no revisa los tipos de las plantillas. Los avisos del
// compilador (importaciones sin usar, diagnósticos extendidos) también cuentan como fallas.
//
//   node tools/angular-aot/check.mjs [módulo/lección]   (necesita npm ci aquí y en la raíz)

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performCompilation, readConfiguration } from '@angular/compiler-cli';
import ts from 'typescript';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const data = join(here, '../../_data/course/angular');
const out = join(here, '.tmp');
const only = process.argv[2];

/** Cada programa a compilar: una carpeta con sus archivos. */
function programs() {
  const found = [];
  const modules = readdirSync(data, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  for (const { name: module } of modules) {
    for (const file of readdirSync(join(data, module))) {
      const lesson = file.replace(/\.yml$/, '');
      if (only && only !== `${module}/${lesson}`) continue;
      const source = parse(readFileSync(join(data, module, file), 'utf8'));
      for (const step of source.shared.steps) {
        if (step.kind !== 'exercise' || step.mode !== 'component') continue;
        const files = Object.fromEntries(
          step.files.map((item) => [item.name, item.solution ?? item.starter]),
        );
        found.push({ where: `${module}/${lesson}/${step.id}`, files });
      }
      for (const lang of ['es', 'en']) {
        for (const [id, texts] of Object.entries(source[lang].steps)) {
          const text = ['text', 'instructions', 'explanation']
            .map((key) => texts[key] ?? '')
            .join('\n');
          const examples = [...text.matchAll(/```ts\n((?:(?!```)[\s\S])*?)```\s*\n\s*```text\n/g)];
          examples.forEach(([, code], i) => {
            if (!/export class App\b/.test(code)) return;
            found.push({ where: `${module}/${lesson}/${lang}-${id}-${i + 1}`, files: { 'app.ts': code } });
          });
        }
      }
    }
  }
  return found;
}

rmSync(out, { recursive: true, force: true });
const list = programs();
const roots = [];
for (const { where, files } of list) {
  for (const [name, text] of Object.entries(files)) {
    const path = join(out, where, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    if (name.endsWith('.ts')) roots.push(relative(out, path).replaceAll('\\', '/'));
  }
}
const tsconfig = join(out, 'tsconfig.json');
mkdirSync(out, { recursive: true });
writeFileSync(
  tsconfig,
  JSON.stringify({
    compilerOptions: {
      target: 'ES2022',
      module: 'preserve',
      moduleResolution: 'bundler',
      lib: ['ES2022', 'dom', 'dom.iterable'],
      types: [],
      strict: true,
      noImplicitOverride: true,
      noPropertyAccessFromIndexSignature: true,
      noImplicitReturns: true,
      noFallthroughCasesInSwitch: true,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      skipLibCheck: true,
      isolatedModules: true,
      noEmit: true,
    },
    angularCompilerOptions: {
      strictTemplates: true,
      strictInjectionParameters: true,
      strictInputAccessModifiers: true,
    },
    files: roots,
  }),
);

const config = readConfiguration(tsconfig);
const result = performCompilation({ rootNames: config.rootNames, options: config.options });
const found = [...config.errors, ...result.diagnostics];
if (found.length > 0) {
  console.error(
    ts.formatDiagnosticsWithColorAndContext(found, {
      getCurrentDirectory: () => out,
      getCanonicalFileName: (name) => name,
      getNewLine: () => '\n',
    }),
  );
  console.error(`${found.length} problema(s) en ${list.length} programas.`);
  process.exit(1);
}
console.log(`${list.length} programas compilan con AOT y strictTemplates.`);
rmSync(out, { recursive: true, force: true });
