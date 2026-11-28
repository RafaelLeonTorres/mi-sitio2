// @ts-check
// Las bibliotecas de tipos que revisan los ejercicios de TypeScript del curso de Angular: las de
// ES2022 y las de decoradores de TypeScript 6 (el paquete typescript6), sin las del navegador. Las usan
// scripts/angular-runtime.mjs (las publica en un JSON) y las pruebas de lecciones.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['lib.es2022.d.ts', 'lib.decorators.d.ts', 'lib.decorators.legacy.d.ts'];

/**
 * Cada archivo `lib.*.d.ts` que hace falta, siguiendo sus `/// <reference lib="..." />`.
 * @param {string} [root]
 * @returns {Record<string, string>}
 */
export function typescriptLibs(root = '.') {
  const folder = join(root, 'node_modules/typescript6/lib');
  /** @type {Record<string, string>} */
  const libs = {};
  const pending = [...ROOTS];
  for (let name = pending.pop(); name !== undefined; name = pending.pop()) {
    if (name in libs) continue;
    const text = readFileSync(join(folder, name), 'utf8');
    libs[name] = text;
    for (const [, reference] of text.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"\s*\/>/g))
      pending.push(`lib.${reference}.d.ts`);
  }
  return Object.fromEntries(Object.entries(libs).sort(([a], [b]) => a.localeCompare(b)));
}
