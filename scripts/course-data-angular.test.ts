// La forma de los datos del curso de Angular: el temario, los textos de las lecciones, los archivos
// y las revisiones de cada ejercicio, las reglas y sus etiquetas, y las explicaciones de errores. Que
// las soluciones pasen y los códigos iniciales no, lo prueba labs/course/engines/angular/lessons.test.ts.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { isSyntaxName, RULE_KINDS } from '../labs/course/engines/angular/rules';
import { commonCatalogChecks, commonLessonChecks, LANGS, type Json } from './course-lesson-checks';
import { lessonData, modules } from './course-pages.mjs';

const root = '.';
const COURSE = 'angular';
const catalog = modules(root, COURSE);
const lessons = catalog.flatMap((module) =>
  module.lessons.map((id) => ({
    module: module.id,
    id,
    data: lessonData(root, COURSE, module.id, id),
  })),
);
const read = (path: string): Json => parse(readFileSync(path, 'utf8')) as Json;
const ui = read('_data/course/ui-angular.yml') as Record<'es' | 'en', Record<string, Json>>;
const errors = (read('_data/course/angular/errors.yml') ?? {}) as Record<string, Json>;

const CHECK_KEYS = [
  'render',
  'interact',
  'console',
  'requests',
  'url',
  'stdout',
  'contains',
  'throws',
];
const RENDER_KEYS = [
  'selector',
  'text',
  'texts',
  'contains',
  'count',
  'value',
  'checked',
  'disabled',
  'visible',
  'focused',
  'attr',
  'class',
  'noClass',
  'style',
];
const ACTION_KEYS = [
  'click',
  'type',
  'select',
  'press',
  'focus',
  'blur',
  'submit',
  'wait',
  'navigate',
  'back',
];
const ACTION_EXTRA = ['nth', 'text', 'value', 'key'];
const CONSOLE_KEYS = ['errors', 'logs', 'contains', 'error'];
const REQUEST_KEYS = ['url', 'method', 'params', 'headers', 'body', 'count'];
const ROUTE_KEYS = ['method', 'path', 'status', 'body', 'collection', 'delay', 'fail', 'headers'];

const unknown = (value: Json, allowed: readonly string[]) =>
  Object.keys(value).filter((key) => !allowed.includes(key));

describe('temario del curso de Angular', () => {
  commonCatalogChecks(root, COURSE);
});

describe('textos del motor de Angular', () => {
  it('cada falla de revisión y cada regla tienen su mensaje en los dos idiomas', () => {
    const failures = [
      ...['missing', 'count', 'texts', 'text', 'contains', 'value', 'checked', 'unchecked'],
      ...['disabled', 'enabled', 'visible', 'hidden', 'focused', 'attr', 'attrMissing', 'noAttr'],
      ...['class', 'noClass', 'style', 'actionDisabled', 'noOption', 'url', 'request'],
      ...['requestCount', 'consoleErrors', 'consoleLogs', 'consoleContains', 'consoleError'],
      ...['stdout', 'stdoutContains', 'throws', 'error', 'other'],
    ];
    for (const lang of LANGS) {
      for (const kind of failures)
        expect(ui[lang]['failed']![kind], `${lang} ${kind}`).toBeTruthy();
      for (const kind of RULE_KINDS)
        expect(ui[lang]['rules']![kind], `${lang} ${kind}`).toBeTruthy();
      for (const problem of [
        'previewIdle',
        'quiet',
        'ran',
        'tooLong',
        'typeErrors',
        'types',
        'CourseLoopError',
        'CourseImportError',
        'CoursePackageError',
        'CourseEntryError',
      ])
        expect(ui[lang]['problems']![problem], `${lang} ${problem}`).toBeTruthy();
    }
  });

  it('las explicaciones de errores son de códigos NG o TS, en los dos idiomas', () => {
    for (const [code, note] of Object.entries(errors)) {
      expect(code).toMatch(/^(NG0?\d{3,4}|TS\d{4,5})$/);
      for (const lang of LANGS)
        expect(String(note[lang] ?? '').trim(), `${code} ${lang}`).not.toBe('');
    }
  });
});

describe.each(lessons.length ? lessons : [])('lección $module/$id', ({ data }) => {
  const shared = data['shared'] as { steps: Json[] };
  commonLessonChecks(data, { kinds: ['read', 'exercise', 'choice'], braces: true });

  const exercises = shared.steps.filter((step) => step['kind'] === 'exercise');

  it('cada ejercicio dice su modo y trae sus archivos o su código', () => {
    for (const step of exercises) {
      const id = String(step['id']);
      expect(['component', 'typescript'], `${id} mode`).toContain(step['mode']);
      const files = step['files'] as Json[] | undefined;
      if (step['mode'] === 'component') expect(files, `${id} files`).toBeDefined();
      if (!files) {
        expect(typeof step['starter'], `${id} starter`).toBe('string');
        expect(typeof step['solution'], `${id} solution`).toBe('string');
        expect(step['solution'], `${id} cambia algo`).not.toBe(step['starter']);
        continue;
      }
      expect(files.length, `${id} de 1 a 3 archivos`).toBeLessThanOrEqual(3);
      const names = files.map((file) => String(file['name']));
      expect(new Set(names).size, `${id} nombres únicos`).toBe(names.length);
      for (const file of files) {
        expect(file['name'], `${id} nombre`).toMatch(/^[a-z0-9]+([.-][a-z0-9]+)*\.(ts|html|css)$/);
        expect(unknown(file, ['name', 'starter', 'solution', 'readonly']), `${id}`).toEqual([]);
        expect(typeof file['starter'], `${id} ${String(file['name'])} starter`).toBe('string');
        if (file['readonly']) expect(file['solution'], `${id} de solo lectura`).toBeUndefined();
      }
      const entry = (step['entry'] as string | undefined) ?? names[0]!;
      expect(names, `${id} entry`).toContain(entry);
      expect(entry, `${id} entry es .ts`).toMatch(/\.ts$/);
      expect(
        files.some(
          (file) =>
            !file['readonly'] &&
            file['solution'] !== undefined &&
            file['solution'] !== file['starter'],
        ),
        `${id}: la solución cambia algún archivo`,
      ).toBe(true);
      const size = (key: 'starter' | 'solution') =>
        files.reduce((sum, file) => sum + String(file[key] ?? file['starter']).length, 0);
      expect(size('starter'), `${id} tamaño`).toBeLessThanOrEqual(20_000);
      expect(size('solution'), `${id} tamaño`).toBeLessThanOrEqual(20_000);
    }
  });

  it('las revisiones y las reglas están completas y no traen claves de más', () => {
    for (const step of exercises) {
      const id = String(step['id']);
      const checks = (step['checks'] as Json[] | undefined) ?? [];
      const runs = (step['runs'] as Json[] | undefined) ?? [];
      const rules = (step['rules'] as Json[] | undefined) ?? [];
      const types = step['types'] !== undefined;
      expect(checks.length + runs.length + rules.length + (types ? 1 : 0), id).toBeGreaterThan(0);
      for (const run of runs) {
        expect(unknown(run, ['stdout', 'contains', 'throws']), `${id} runs`).toEqual([]);
        if ('stdout' in run) expect(typeof run['stdout'], `${id} stdout`).toBe('string');
      }
      for (const check of checks) {
        const kinds = Object.keys(check).filter((key) => key !== 'within');
        expect(kinds.length, `${id} una revisión por elemento: ${JSON.stringify(check)}`).toBe(1);
        expect(CHECK_KEYS, `${id} ${kinds[0]}`).toContain(kinds[0]);
        const render = check['render'] as Json | undefined;
        if (render) {
          expect(unknown(render, RENDER_KEYS), `${id} render`).toEqual([]);
          expect(typeof render['selector'], `${id} selector`).toBe('string');
          for (const key of ['text', 'contains', 'value', 'class', 'noClass'])
            if (key in render) expect(typeof render[key], `${id} ${key}`).toBe('string');
          if (render['texts'])
            expect(
              (render['texts'] as unknown[]).every((item) => typeof item === 'string'),
              `${id} texts`,
            ).toBe(true);
          for (const value of Object.values((render['attr'] as Json | undefined) ?? {}))
            expect(value === null || typeof value === 'string', `${id} attr`).toBe(true);
        }
        for (const action of (check['interact'] as Json[] | undefined) ?? []) {
          const verbs = Object.keys(action).filter((key) => ACTION_KEYS.includes(key));
          expect(verbs.length, `${id} acción ${JSON.stringify(action)}`).toBe(1);
          expect(unknown(action, [...ACTION_KEYS, ...ACTION_EXTRA]), `${id} acción`).toEqual([]);
          if (verbs[0] === 'type') expect(typeof action['text'], `${id} type`).toBe('string');
          if (verbs[0] === 'press') expect(typeof action['key'], `${id} press`).toBe('string');
          if (verbs[0] === 'select') expect(action['value'], `${id} select`).toBeDefined();
        }
        if (check['console'])
          expect(unknown(check['console'] as Json, CONSOLE_KEYS), `${id} console`).toEqual([]);
        if (check['requests'])
          expect(unknown(check['requests'] as Json, REQUEST_KEYS), `${id} requests`).toEqual([]);
      }
      const backend = step['backend'] as Json | undefined;
      if (backend) {
        expect(unknown(backend, ['delay', 'data', 'routes']), `${id} backend`).toEqual([]);
        for (const route of backend['routes'] as Json[]) {
          expect(unknown(route, ROUTE_KEYS), `${id} ruta`).toEqual([]);
          expect(String(route['path']), `${id} ruta`).toMatch(/^\//);
          if (route['collection'])
            expect(Object.keys((backend['data'] as Json) ?? {}), id).toContain(route['collection']);
        }
      }
      for (const rule of rules) {
        expect(RULE_KINDS, `${id} regla`).toContain(rule['kind']);
        expect(unknown(rule, ['kind', 'name', 'min', 'file']), `${id} regla`).toEqual([]);
        expect(typeof rule['name'], `${id} regla name`).toBe('string');
        if (String(rule['kind']).endsWith('-syntax')) {
          const name = String(rule['name']);
          expect(isSyntaxName(name), `${id}: ${name} es de SyntaxKind`).toBe(true);
          for (const lang of LANGS)
            expect(ui[lang]['syntax']![name], `${id}: etiqueta ${lang} de ${name}`).toBeTruthy();
        }
      }
    }
  });

  it('los ejercicios de TypeScript de un archivo no piden revisar lo que se ve', () => {
    for (const step of exercises.filter((item) => item['mode'] === 'typescript'))
      for (const check of (step['checks'] as Json[] | undefined) ?? [])
        expect(
          Object.keys(check).every((key) =>
            ['stdout', 'contains', 'throws', 'console', 'within'].includes(key),
          ),
          String(step['id']),
        ).toBe(true);
  });
});
