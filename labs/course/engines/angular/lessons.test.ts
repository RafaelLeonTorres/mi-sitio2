/// <reference types="vite/client" />
// @vitest-environment jsdom
// Cada lección del curso de Angular, con el mismo motor que el navegador: la solución de cada
// ejercicio pasa sus revisiones, sus reglas y sus tipos sin errores en la consola; el código inicial
// no pasa; y los ejemplos del texto muestran lo que dicen. Cada código de errors.yml tiene un programa
// que lo produce. Para una sola lección: npx vitest run engines/angular/lessons -t typescript/functions

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import catalogSource from '../../../../_data/course/catalog.yml?raw';
import errorsSource from '../../../../_data/course/angular/errors.yml?raw';
import { typescriptLibs } from '../../../../scripts/angular-lib.mjs';
import { mainText, solutionOf, starterOf } from '../../document';
import type { Code, StepData } from '../../types';
import { checksOf, requestOf, typesPass } from './adapter';
import { compileStep } from './compile';
import { ERROR_PROGRAMS } from './error-programs';
import type { Check, CompileRequest } from './protocol';
import { normalize, textOf } from './runtime/dom';
import { run } from './runtime/harness';
import { LIBRARIES } from './runtime/libraries';

const libs = typescriptLibs();

const sources = import.meta.glob('../../../../_data/course/angular/*/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

type Texts = Record<string, Record<string, unknown>>;
interface Lesson {
  readonly shared: { readonly steps: readonly StepData[] };
  readonly es: { readonly steps: Texts };
  readonly en: { readonly steps: Texts };
}

const lessons = Object.entries(sources).map(([path, text]) => ({
  name: path.replace(/^.*\/angular\//, '').replace(/\.yml$/, ''),
  data: parse(text) as Lesson,
}));
const catalog = (
  parse(catalogSource) as { angular: { modules: { id: string; lessons: string[] }[] } }
).angular.modules;

/** Compila y corre lo que pida un paso, como Enviar. */
async function attempt(step: StepData, code: Code, within?: number) {
  const request = requestOf(
    {
      step,
      code: mainText(step, code),
      ...(typeof code === 'string' ? {} : { files: code }),
    },
    'submit',
  );
  const compiled = compileStep(request, libs);
  if (compiled.diagnostics.length > 0)
    return { passed: false, errors: [], why: { diagnostics: compiled.diagnostics } };
  const checks: Check[] = checksOf(step).map((check) =>
    within === undefined ? check : { ...check, within: Math.min(check.within ?? within, within) },
  );
  const handle = await run(
    {
      mode: request.mode,
      modules: compiled.modules,
      resources: compiled.resources,
      entry: request.entry.replace(/\.ts$/, ''),
      checks,
      ...(step.backend ? { backend: step.backend } : {}),
      ...(step.url ? { url: step.url } : {}),
    },
    LIBRARIES,
  );
  const errors = handle.console.errors().map((entry) => entry.text);
  const { result } = handle;
  handle.destroy();
  const failed = result.checks.find((check) => !check.passed);
  const rules = compiled.rules.filter((rule) => !rule.passed);
  const types = request.mode !== 'typescript' || typesPass(step, compiled.types);
  const passed =
    !result.error &&
    !failed &&
    result.checks.length === checks.length &&
    rules.length === 0 &&
    types;
  return {
    passed,
    errors,
    why: { error: result.error, failed, rules, types: types ? [] : compiled.types, errors },
  };
}

/** Si el paso cuenta con que la consola muestre errores. */
const expectsErrors = (step: StepData) =>
  checksOf(step).some((check) => check.throws !== undefined || check.console?.error !== undefined);

/** Los ejemplos de un texto: un ```ts seguido de un ```text con lo que se ve o lo que imprime. */
function examples(text: string): { code: string; output: string }[] {
  return [...text.matchAll(/```ts\n((?:(?!```)[\s\S])*?)```\s*\n\s*```text\n([\s\S]*?)```/g)].map(
    ([, code, output]) => ({ code: code!, output: output! }),
  );
}

async function runExample(code: string): Promise<string> {
  const component = /export class App\b/.test(code);
  const entry = component ? 'app.ts' : 'main.ts';
  const request: CompileRequest = {
    files: { [entry]: code },
    entry,
    mode: component ? 'component' : 'typescript',
    rules: [],
    typeCheck: !component,
  };
  const compiled = compileStep(request, libs);
  expect(compiled.diagnostics, code).toEqual([]);
  expect(compiled.types, code).toEqual([]);
  const handle = await run(
    {
      mode: request.mode,
      modules: compiled.modules,
      resources: compiled.resources,
      entry: entry.replace(/\.ts$/, ''),
      checks: component ? [{ console: { errors: 'none' } }] : [],
    },
    LIBRARIES,
  );
  const host = document.body.firstElementChild;
  const shown = component ? (host ? textOf(host) : '') : handle.console.stdout();
  const { result } = handle;
  handle.destroy();
  expect(result.error, code).toBeUndefined();
  expect(
    result.checks.filter((check) => !check.passed),
    code,
  ).toEqual([]);
  return component ? shown : shown.trimEnd();
}

describe('lecciones de Angular', () => {
  it('cada archivo de lección está en el temario, y al revés', () => {
    const listed = catalog.flatMap((module) => module.lessons.map((id) => `${module.id}/${id}`));
    expect(lessons.map((lesson) => lesson.name).sort()).toEqual(listed.sort());
  });
});

describe.each(lessons)('$name', ({ data }) => {
  const exercises = data.shared.steps.filter((step) => step.kind === 'exercise');

  // Una lección de lectura (el apéndice) no tiene ejercicios: se comprueba con sus preguntas.
  if (exercises.length === 0) {
    it('es de lectura y trae al menos una pregunta', () => {
      expect(data.shared.steps.some((step) => step.kind === 'choice')).toBe(true);
    });
  } else {
    it.each(exercises.map((step) => [step.id, step] as const))(
      '%s: la solución pasa',
      async (_, step) => {
        const outcome = await attempt(step, solutionOf(step));
        expect(outcome.passed, JSON.stringify(outcome.why, null, 2)).toBe(true);
        if (!expectsErrors(step)) expect(outcome.errors).toEqual([]);
      },
    );

    it.each(exercises.map((step) => [step.id, step] as const))(
      '%s: el código inicial no pasa',
      async (_, step) => {
        const outcome = await attempt(step, starterOf(step), 150);
        expect(outcome.passed, 'el código inicial ya resuelve el paso').toBe(false);
      },
    );
  }

  const found = (['es', 'en'] as const).flatMap((lang) =>
    Object.entries(data[lang].steps).flatMap(([id, texts]) =>
      ['text', 'instructions', 'explanation'].flatMap((key) =>
        examples(String(texts[key] ?? '')).map((example, i) => ({
          where: `${lang} ${id} ${key} ${i + 1}`,
          ...example,
        })),
      ),
    ),
  );
  if (found.length > 0)
    it.each(found)('el ejemplo $where muestra lo que dice', async ({ code, output }) => {
      const component = /export class App\b/.test(code);
      const shown = await runExample(code);
      expect(shown).toBe(component ? normalize(output) : output.trimEnd());
    });
});

describe('errores explicados', () => {
  const notes = (parse(errorsSource) ?? {}) as Record<string, unknown>;

  it('cada código de errors.yml tiene un programa que lo produce', () => {
    expect(Object.keys(notes).sort()).toEqual(Object.keys(ERROR_PROGRAMS).sort());
  });

  it.each(Object.entries(ERROR_PROGRAMS))('%s se produce', async (code, program) => {
    const entry = program.mode === 'typescript' ? 'main.ts' : 'app.ts';
    const files = { [entry]: program.code, ...program.files };
    const compiled = compileStep(
      { files, entry, mode: program.mode, rules: [], typeCheck: program.mode === 'typescript' },
      libs,
    );
    const found = [...compiled.diagnostics, ...compiled.types].map((d) => d.code);
    if (found.includes(code)) return;
    expect(compiled.diagnostics).toEqual([]);
    const handle = await run(
      {
        mode: program.mode,
        modules: compiled.modules,
        resources: compiled.resources,
        entry: entry.replace(/\.ts$/, ''),
        checks: program.checks ?? [],
      },
      LIBRARIES,
    );
    const messages = [
      ...handle.console.entries.map((item) => item.text),
      handle.result.error?.message ?? '',
    ].join('\n');
    handle.destroy();
    expect(messages).toMatch(new RegExp(`\\b${code}\\b`));
  });
});
