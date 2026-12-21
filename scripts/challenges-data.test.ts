import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { CsChallenge } from '../labs/challenges/csharp/data';
import { tableColumns, type Dataset, type SqlChallenge } from '../labs/challenges/sql/data';

// Revisa los datos de los retos antes de correrlos. Los de SQL: que usen tablas y columnas de la
// base de ejemplo, que traigan lo que pide su forma de revisar (verify, query, reglas del plan) y
// que sus casos tengan ejemplos y filas bien formadas. Los de C#: el método que se llama, casos
// con los mismos argumentos y un resultado o una excepción, y reglas con su nombre. De todos: que
// sus textos estén completos, que el catálogo los liste a todos una sola vez en su lenguaje y que
// Jekyll lea el YAML igual que las pruebas. Las soluciones de SQL se corren en
// challenge-solutions.test.ts y las de C# con dotnet test dotnet/challenges/Tests.

interface Texts {
  slug: string;
  title: string;
  summary: string;
  statement: string;
  hints: string[];
  explanation: string;
  /** El código propio del idioma; si no lo trae, vale el de `shared`. */
  starter?: string;
  solution?: string;
  prelude?: string;
  harness?: string;
}
interface ChallengeFile {
  shared: SqlChallenge | CsChallenge;
  es: Texts;
  en: Texts;
}

const CATEGORIES = ['queries', 'optimization', 'changes'];
const CS_CATEGORIES = ['fundamentals', 'linq', 'algorithms', 'advanced', 'oop'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const CHECKS: Record<string, string> = { queries: 'rows', changes: 'table' };
const CS_RULES = ['uses-type', 'avoids-type', 'private-constructor'];
const IDENTIFIER = /^[A-Z][A-Za-z0-9]*$/;

type CodeField = 'starter' | 'solution' | 'prelude' | 'harness';
/** El código de un reto en un idioma: el del idioma si lo trae, y si no el de `shared`. */
const codeOf = (challenge: CsChallenge, texts: Texts, field: CodeField): string | undefined =>
  texts[field] ?? challenge[field];

const datasetFile = parse(readFileSync('_data/labs/challenge-datasets.yml', 'utf8')) as {
  shared: Dataset;
  es: { tables: { id: string }[]; generators: { id: string }[] };
  en: { tables: { id: string }[]; generators: { id: string }[] };
};
const dataset = datasetFile.shared;
// Los retos con `dialect: postgresql` usan la base del curso de PostgreSQL.
const pgDataset = (
  parse(readFileSync('_data/course/postgresql/dataset.yml', 'utf8')) as { shared: Dataset }
).shared;
const datasetOf = (challenge: SqlChallenge) =>
  challenge.dialect === 'postgresql' ? pgDataset : dataset;
const ui = parse(readFileSync('_data/labs/challenge-ui.yml', 'utf8')) as {
  shared: { catalog: { language: string; category: string; challenges: string[] }[] };
};
const scenarios = (
  parse(readFileSync('_data/labs/sql.yml', 'utf8')) as { shared: { scenarios: { id: string }[] } }
).shared.scenarios.map((scenario) => scenario.id);

const ids = readdirSync('_data/labs/challenges')
  .filter((name) => name.endsWith('.yml'))
  .map((name) => name.replace(/\.yml$/, ''))
  .sort();
const sources = new Map(
  ids.map((id) => [id, readFileSync(`_data/labs/challenges/${id}.yml`, 'utf8')]),
);
const files = new Map(ids.map((id) => [id, parse(sources.get(id) ?? '') as ChallengeFile]));
const sqlIds = ids.filter((id) => files.get(id)?.shared.language === 'sql');
const csIds = ids.filter((id) => files.get(id)?.shared.language === 'csharp');

const tableOf = (challenge: SqlChallenge, name: string) =>
  datasetOf(challenge).tables.find((table) => table.id === name);
const lower = (values: readonly string[]) => values.map((value) => value.toLowerCase());
/** El grupo del catálogo de un reto: su lenguaje o, en SQL, su dialecto si lo trae. */
const trackOf = (shared: SqlChallenge | CsChallenge | undefined) =>
  shared?.language === 'sql' && shared.dialect ? shared.dialect : shared?.language;

/** Las columnas que un INSERT tiene que traer: NOT NULL o clave, sin IDENTITY. */
function requiredColumns(ddl: string): string[] {
  const body = ddl.slice(ddl.indexOf('(') + 1, ddl.lastIndexOf(')'));
  const keys = [...body.matchAll(/PRIMARY KEY\s*\(([^)]*)\)/gi)].flatMap((match) =>
    (match[1] ?? '').split(',').map((column) => column.trim()),
  );
  const inline = body
    .split('\n')
    .map((line) => line.trim())
    // Una columna con IDENTITY o con DEFAULT toma su valor sola si el INSERT no la trae.
    .filter(
      (line) =>
        /\b(?:NOT NULL|PRIMARY KEY)\b/i.test(line) && !/\b(?:IDENTITY|DEFAULT)\b/i.test(line),
    )
    .filter((line) => !/^(?:PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\b/i.test(line))
    .map((line) => line.split(/\s+/)[0] ?? '');
  return [...new Set([...inline, ...keys])];
}

describe('base de ejemplo de los retos', () => {
  it('cada tabla se llama como su CREATE TABLE y sus filas tienen sus columnas', () => {
    for (const table of dataset.tables) {
      expect(new RegExp(`CREATE TABLE ${table.id}\\s*\\(`).test(table.ddl), table.id).toBe(true);
      const columns = lower(tableColumns(table.ddl));
      for (const column of [...table.sample.columns, ...Object.keys(table.defaults ?? {})]) {
        expect(columns.includes(column.toLowerCase()), `${table.id}.${column}`).toBe(true);
      }
      for (const row of table.sample.rows) expect(row).toHaveLength(table.sample.columns.length);
    }
  });

  it('los textos en español e inglés siguen el orden de las tablas y de los generadores', () => {
    const tables = dataset.tables.map((table) => table.id);
    const generators = dataset.generators.map((generator) => generator.id);
    for (const lang of [datasetFile.es, datasetFile.en]) {
      expect(lang.tables.map((table) => table.id)).toEqual(tables);
      expect(lang.generators.map((generator) => generator.id)).toEqual(generators);
    }
  });
});

/** Los textos de un reto: completos y con tres pistas. */
function checkTexts(file: ChallengeFile): void {
  for (const texts of [file.es, file.en]) {
    for (const key of ['title', 'summary', 'statement', 'explanation'] as const) {
      expect(texts[key].trim(), key).not.toBe('');
    }
    expect(texts.hints).toHaveLength(3);
  }
}

describe('todos los retos', () => {
  it('el catálogo los lista a todos una sola vez, en su lenguaje y su categoría', () => {
    const listed = ui.shared.catalog.flatMap((group) => group.challenges);
    expect([...listed].sort()).toEqual(ids);
    for (const group of ui.shared.catalog) {
      for (const id of group.challenges) {
        expect(trackOf(files.get(id)?.shared), id).toBe(group.language);
        expect(files.get(id)?.shared.category, id).toBe(group.category);
      }
    }
  });

  it('las categorías de un lenguaje van juntas en el catálogo', () => {
    const languages = ui.shared.catalog.map((group) => group.language);
    const runs = languages.filter((language, index) => language !== languages[index - 1]);
    expect(new Set(runs).size).toBe(runs.length);
  });

  it('los slugs no se repiten y el de inglés es el id', () => {
    const es = ids.map((id) => files.get(id)?.es.slug);
    expect(new Set(es).size).toBe(ids.length);
    for (const id of ids) {
      expect(files.get(id)?.en.slug).toBe(id);
      expect(files.get(id)?.es.slug ?? '').toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  // Jekyll lee los datos con YAML 1.1 y las pruebas con YAML 1.2. En 1.1, `no`, `on` u `off` sin
  // comillas son booleanos, `010` es octal y `2024-01-05` es una fecha: entre comillas no cambian.
  for (const id of ids) {
    it(`${id}: YAML 1.1 lo lee igual que YAML 1.2`, () => {
      const source = sources.get(id) ?? '';
      expect(parse(source, { version: '1.1' })).toEqual(parse(source));
    });
  }
});

describe('retos de SQL', () => {
  for (const id of sqlIds) {
    const file = files.get(id);
    if (!file || file.shared.language !== 'sql') continue;
    const challenge = file.shared;

    it(`${id}: forma, tablas y forma de revisar`, () => {
      expect(challenge.language).toBe('sql');
      expect([undefined, 'postgresql']).toContain(challenge.dialect);
      // La intercalación de SQL Server es del curso de T-SQL; un reto de PostgreSQL usa la suya.
      if (challenge.dialect) expect(challenge.collation).toBeUndefined();
      expect(CATEGORIES).toContain(challenge.category);
      expect(DIFFICULTIES).toContain(challenge.difficulty);
      expect(challenge.tables.length).toBeGreaterThan(0);
      for (const name of challenge.tables) expect(tableOf(challenge, name), name).toBeDefined();
      expect(challenge.starter.trim()).not.toBe('');
      expect(challenge.solution.trim()).not.toBe('');
      expect(challenge.solution.trim()).not.toBe(challenge.starter.trim());
      const expectedCheck = CHECKS[challenge.category];
      if (expectedCheck) expect(challenge.check).toBe(expectedCheck);
      else expect(['plan', 'index']).toContain(challenge.check);
      if (challenge.check === 'table') expect(challenge.verify?.trim()).toBeTruthy();
      if (challenge.check === 'index') expect(challenge.query?.trim()).toBeTruthy();
      if (challenge.category === 'optimization') {
        expect(challenge.plan?.length ?? 0).toBeGreaterThan(0);
        expect(challenge.cases.some((data) => data.explain)).toBe(true);
      }
      for (const rule of challenge.plan ?? []) {
        if ('table' in rule) expect(challenge.tables).toContain(rule.table);
      }
    });

    it(`${id}: casos con ejemplos y filas bien formadas`, () => {
      expect(challenge.cases.some((data) => data.sample)).toBe(true);
      challenge.cases.forEach((data, index) => {
        const where = `caso ${index + 1}`;
        for (const [name, rows] of Object.entries(data.tables ?? {})) {
          expect(challenge.tables, where).toContain(name);
          const table = tableOf(challenge, name);
          if (!table) continue;
          const columns = lower(tableColumns(table.ddl));
          for (const column of rows.columns) {
            expect(columns.includes(column.toLowerCase()), `${where}: ${name}.${column}`).toBe(
              true,
            );
          }
          const given = lower([...rows.columns, ...Object.keys(table.defaults ?? {})]);
          if (rows.rows.length > 0) {
            for (const column of requiredColumns(table.ddl)) {
              expect(
                given.includes(column.toLowerCase()),
                `${where}: falta ${name}.${column}`,
              ).toBe(true);
            }
          }
          for (const row of rows.rows) expect(row, where).toHaveLength(rows.columns.length);
        }
        for (const generator of data.generate ?? []) {
          expect(
            datasetOf(challenge).generators.some((item) => item.id === generator),
            `${where}: ${generator}`,
          ).toBe(true);
        }
        if (challenge.check === 'rows' || challenge.check === 'table') {
          expect(data.expected, `${where}: sin resultado esperado`).toBeDefined();
        }
        for (const row of data.expected?.rows ?? []) {
          expect(row, where).toHaveLength(data.expected?.columns.length ?? 0);
        }
      });
    });

    it(`${id}: textos completos en los dos idiomas`, () => {
      checkTexts(file);
      for (const texts of [file.es, file.en]) {
        // Los enlaces al laboratorio de rendimiento van a un escenario que existe.
        const all = [texts.statement, texts.explanation, ...texts.hints].join('\n');
        for (const match of all.matchAll(/\]\(\.\.\/\.\.\/sql\/#sql-([a-z-]+)\)/g)) {
          expect(scenarios, `#sql-${match[1] ?? ''}`).toContain(match[1]);
        }
      }
    });
  }
});

describe('retos de C#', () => {
  it('hay retos de C#', () => {
    expect(csIds.length).toBeGreaterThan(0);
  });

  for (const id of csIds) {
    const file = files.get(id);
    if (!file || file.shared.language !== 'csharp') continue;
    const challenge = file.shared;

    it(`${id}: forma, método que se llama y reglas`, () => {
      expect(CS_CATEGORIES).toContain(challenge.category);
      expect(DIFFICULTIES).toContain(challenge.difficulty);
      expect(challenge.entry.type).toMatch(IDENTIFIER);
      expect(challenge.entry.method).toMatch(IDENTIFIER);
      expect(['exact', 'unordered', undefined]).toContain(challenge.compare);
      // El tipo que se llama está en el arnés, si lo hay, o en el código del visitante.
      const declares = new RegExp(`\\b(?:class|struct|record) ${challenge.entry.type}\\b`);
      for (const language of ['es', 'en'] as const) {
        const texts = file[language];
        const starter = codeOf(challenge, texts, 'starter') ?? '';
        const solution = codeOf(challenge, texts, 'solution') ?? '';
        expect(starter.trim(), `${language}: falta el código inicial`).not.toBe('');
        expect(solution.trim(), `${language}: falta la solución`).not.toBe('');
        expect(solution.trim(), language).not.toBe(starter.trim());
        const harness = codeOf(challenge, texts, 'harness');
        if (harness) expect(harness, language).toMatch(declares);
        else {
          expect(starter, language).toMatch(declares);
          expect(solution, language).toMatch(declares);
        }
      }
      for (const rule of challenge.rules ?? []) {
        expect(CS_RULES).toContain(rule.kind);
        expect(rule.type.trim()).not.toBe('');
        expect(rule.name.trim()).not.toBe('');
      }
    });

    it(`${id}: casos con ejemplos, los mismos argumentos y un resultado o una excepción`, () => {
      expect(challenge.cases.some((data) => data.sample)).toBe(true);
      const arity = challenge.cases[0]?.args?.length ?? 0;
      challenge.cases.forEach((data, index) => {
        const where = `caso ${index + 1}`;
        expect(Array.isArray(data.args ?? []), where).toBe(true);
        expect(data.args?.length ?? 0, where).toBe(arity);
        expect('expected' in data !== (data.throws !== undefined), where).toBe(true);
        if (data.throws !== undefined) expect(data.throws, where).toMatch(/^[A-Z]\w*Exception$/);
      });
    });

    it(`${id}: textos completos en los dos idiomas`, () => {
      checkTexts(file);
    });
  }
});
