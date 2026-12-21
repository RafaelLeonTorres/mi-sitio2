import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  capture,
  captureYaml,
  capturedSteps,
  comparable,
  replaceCaptured,
  sameOutput,
  toCaptured,
  toMessages,
  type Captured,
} from './sqlserver-capture.mjs';
import { connectionString, runScripts, sessionOf, splitBatches } from './sqlserver-client.mjs';

// El script de capturas y su cliente, sin servidor: partir un script en lotes, guardar lo que devolvió
// SQL Server en el YAML de la lección y compararlo. Con MSSQL_CONNECTION, la última prueba corre los
// pasos capturados de verdad (lo mismo que `node scripts/sqlserver-capture.mjs --check`).

describe('splitBatches', () => {
  it('parte por las líneas que solo dicen GO, sin importar las mayúsculas ni los espacios', () => {
    expect(splitBatches('SELECT 1;\nGO\n  go  \nSELECT 2;\nGO\n')).toEqual([
      'SELECT 1;',
      'SELECT 2;',
    ]);
  });

  it('cada lote empieza en la línea que sigue al GO, como SSMS: sus números de línea cuentan desde ahí', () => {
    expect(splitBatches('A\nGO\n\nB')).toEqual(['A', '\nB']);
  });

  it('un script sin GO es un solo lote, y GOTO o un comentario no lo parten', () => {
    expect(splitBatches('SELECT 1;\nGOTO fin;\n-- GO\nfin:')).toEqual([
      'SELECT 1;\nGOTO fin;\n-- GO\nfin:',
    ]);
  });

  it('descarta los lotes vacíos y entiende los saltos de línea de Windows', () => {
    expect(splitBatches('GO\r\nSELECT 1;\r\nGO\r\n\r\nGO\r\n')).toEqual(['SELECT 1;']);
    expect(splitBatches('')).toEqual([]);
  });
});

describe('sesiones (la concurrencia)', () => {
  it('la sesión de un lote es el comentario `-- Session X` de su primera línea con texto', () => {
    expect(sessionOf('-- Session A\nSELECT 1;')).toBe('A');
    expect(sessionOf('\n  --   session  B2  \nSELECT 1;')).toBe('B2');
    expect(sessionOf('SELECT 1;\n-- Session A')).toBeNull();
    expect(sessionOf('-- Session A and B\nSELECT 1;')).toBeNull();
    expect(sessionOf('SELECT 1;')).toBeNull();
  });

  it('un script con sesiones las lleva todas: un lote sin su sesión se rechaza antes de correr nada', () => {
    expect(() =>
      runScripts([{ id: 'x', script: '-- Session A\nSELECT 1;\nGO\nSELECT 2;' }], {
        connection: 'Server=sin-servidor',
      }),
    ).toThrow(/el lote 2 no dice su sesión/);
  });
});

const message = (level: number, text: string, number = 0) => ({
  number,
  level,
  state: 1,
  line: 3,
  text,
});

describe('toMessages', () => {
  it('un PRINT y lo de gravedad 10 o menos son texto plano, y un error lleva su encabezado', () => {
    expect(
      toMessages([
        message(0, 'Hola'),
        message(16, 'Divide by zero error encountered.', 8134),
        message(0, 'The statement has been terminated.', 3621),
        message(10, 'Warning: Null value is eliminated.', 8153),
      ]),
    ).toEqual([
      { text: 'Hola' },
      { number: 8134, level: 16, state: 1, line: 3, text: 'Divide by zero error encountered.' },
      { text: 'The statement has been terminated.' },
      { text: 'Warning: Null value is eliminated.' },
    ]);
  });
});

const sample: Captured = {
  server: '16.0.1000.6',
  date: '2026-11-25',
  batches: [
    {
      results: [
        {
          columns: ['Name', 'Price', ''],
          rows: [
            ['Café: "uno"', '189.00', null],
            ['Té', '95.00', 7],
          ],
        },
        { columns: ['On'], rows: [] },
      ],
      messages: [
        { text: 'Hola' },
        { number: 8134, level: 16, state: 1, line: 2, text: 'Divide by zero error encountered.' },
      ],
    },
    { results: [], messages: [] },
  ],
};

const lesson = `shared:
  minutes: 5
  steps:
    - id: a
      kind: read
    - id: b
      kind: captured
      script: |
        SELECT 1;
      captured:
        server: "1.0"
        date: "2020-01-01"
        batches:
          - results: []
            messages: []
      predict:
        answer: 0
    - id: c
      kind: captured
      script: |
        SELECT 2;
es:
  slug: x
`;

describe('captureYaml y replaceCaptured', () => {
  /** La lección con el bloque de un paso, leída de vuelta. */
  const captured = (text: string, id: string) =>
    (parse(text) as { shared: { steps: { id: string; captured?: unknown }[] } }).shared.steps.find(
      (step) => step.id === id,
    )?.captured;

  it('escribe un YAML que se lee de vuelta igual: texto entre comillas, números, NULL y nombres raros', () => {
    const text = `${lesson.split('      captured:')[0]}${captureYaml(sample).join('\n')}\nes:\n  slug: x\n`;
    expect(captured(text, 'b')).toEqual(sample);
  });

  it('reemplaza el bloque de un paso y deja todo lo demás tal cual', () => {
    const next = replaceCaptured(lesson, 'b', captureYaml(sample));
    expect(captured(next, 'b')).toEqual(sample);
    expect(next).toContain('      predict:\n        answer: 0\n    - id: c');
    expect(
      next.startsWith('shared:\n  minutes: 5\n  steps:\n    - id: a\n      kind: read\n'),
    ).toBe(true);
    expect(next.endsWith('es:\n  slug: x\n')).toBe(true);
    expect(captured(next, 'c')).toBeUndefined();
  });

  it('agrega el bloque al final del paso que todavía no lo tiene, antes de la siguiente clave', () => {
    const next = replaceCaptured(lesson, 'c', captureYaml(sample));
    expect(captured(next, 'c')).toEqual(sample);
    expect(next).toContain('        SELECT 2;\n      captured:\n');
    expect(next.endsWith('es:\n  slug: x\n')).toBe(true);
    expect(captured(next, 'b')).toEqual({
      server: '1.0',
      date: '2020-01-01',
      batches: [{ results: [], messages: [] }],
    });
  });

  it('es idempotente: escribir lo mismo otra vez no cambia el archivo', () => {
    const once = replaceCaptured(lesson, 'b', captureYaml(sample));
    expect(replaceCaptured(once, 'b', captureYaml(sample))).toBe(once);
    const twice = replaceCaptured(once, 'c', captureYaml(sample));
    expect(replaceCaptured(twice, 'c', captureYaml(sample))).toBe(twice);
  });

  it('guarda la sesión de cada lote y, si el lote esperó un bloqueo, `waited`, y se lee de vuelta igual', () => {
    const sessions: Captured = {
      server: '16.0.1000.6',
      date: '2026-12-04',
      batches: [
        { session: 'A', results: [], messages: [] },
        {
          session: 'B',
          waited: true,
          results: [{ columns: ['Balance'], rows: [['1400.00']] }],
          messages: [
            { number: 1222, level: 16, state: 51, line: 3, text: 'Lock request time out.' },
          ],
        },
      ],
    };
    const next = replaceCaptured(lesson, 'c', captureYaml(sessions));
    expect(captured(next, 'c')).toEqual(sessions);
    expect(replaceCaptured(next, 'c', captureYaml(sessions))).toBe(next);
    expect(captureYaml(sessions).join('\n')).toContain(
      '          - session: "B"\n            waited: true\n            results:\n',
    );
  });

  it('avisa si el paso no existe', () => {
    expect(() => replaceCaptured(lesson, 'z', captureYaml(sample))).toThrow(/paso z/);
  });
});

describe('comparar capturas', () => {
  it('la versión del servidor y la fecha no cuentan, y los resultados y los mensajes sí', () => {
    expect(sameOutput(sample, { ...sample, server: '16.0.4210.1', date: '2027-01-01' })).toBe(true);
    const other = structuredClone(sample);
    other.batches[0]!.messages[0] = { text: 'Adiós' };
    expect(sameOutput(sample, other)).toBe(false);
    const rows = structuredClone(sample);
    rows.batches[0]!.results[0]!.rows[0]![1] = '190.00';
    expect(sameOutput(sample, rows)).toBe(false);
    expect(sameOutput(undefined, sample)).toBe(false);
    expect(comparable(sample)).toEqual(sample.batches);
  });

  it('el número de sesión de un mensaje no cuenta: depende de las conexiones que se abrieron antes', () => {
    const deadlock = (spid: number) => {
      const copy = structuredClone(sample);
      copy.batches[0]!.messages[0] = {
        text: `Transaction (Process ID ${spid}) was deadlocked on lock resources with another process.`,
      };
      return copy;
    };
    expect(sameOutput(deadlock(52), deadlock(61))).toBe(true);
    const other = deadlock(52);
    other.batches[0]!.messages[0] = {
      text: 'Transaction (Process ID 52) was chosen as the victim.',
    };
    expect(sameOutput(deadlock(52), other)).toBe(false);
  });

  it('toCaptured guarda la sesión y `waited` solo cuando el servidor los trae', () => {
    const run = {
      id: 'x',
      batches: [
        { results: [], messages: [], session: 'A', waited: false },
        { results: [], messages: [], session: 'B', waited: true },
      ],
    };
    expect(toCaptured('1.2.3.4', run, '2026-01-02').batches).toEqual([
      { session: 'A', results: [], messages: [] },
      { session: 'B', waited: true, results: [], messages: [] },
    ]);
    // Sin sesiones (un script de una sola conexión), el lote es el de siempre.
    expect(
      toCaptured(
        '1.2.3.4',
        { id: 'y', batches: [{ results: [], messages: [], session: null }] },
        'd',
      ).batches,
    ).toEqual([{ results: [], messages: [] }]);
  });

  it('toCaptured guarda lo que devolvió el servidor, con los errores y los avisos en su forma', () => {
    const run = {
      id: 'x',
      batches: [
        {
          results: [{ columns: ['a'], rows: [[1]] }],
          messages: [message(16, 'Boom', 50001), message(0, 'Listo')],
        },
      ],
    };
    expect(toCaptured('1.2.3.4', run, '2026-01-02')).toEqual({
      server: '1.2.3.4',
      date: '2026-01-02',
      batches: [
        {
          results: [{ columns: ['a'], rows: [[1]] }],
          messages: [
            { number: 50001, level: 16, state: 1, line: 3, text: 'Boom' },
            { text: 'Listo' },
          ],
        },
      ],
    });
  });
});

describe('los pasos capturados del curso', () => {
  const steps = capturedSteps('.');

  it('se encuentran con su script y su captura', () => {
    // En el orden del temario: los del módulo 3 van antes que los de T-SQL programable.
    const keys = steps.map((step) => step.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'types-functions/collation/conflict',
        'programmable-tsql/try-catch/divide',
        'programmable-tsql/try-catch/keeps-going',
        'programmable-tsql/try-catch/rethrow',
      ]),
    );
    expect(keys.indexOf('types-functions/collation/conflict')).toBeLessThan(
      keys.indexOf('programmable-tsql/try-catch/divide'),
    );
    for (const step of steps) {
      expect(step.script.trim(), step.key).not.toBe('');
      expect(step.captured, step.key).toBeDefined();
    }
  });

  it('están escritos como los escribe el script: volver a escribirlos no cambia nada', () => {
    // Si alguien edita a mano un `captured`, esta prueba lo avisa: lo que vale es lo que graba el script.
    for (const step of steps) {
      const text = readFileSync(step.file, 'utf8');
      expect(replaceCaptured(text, step.id, captureYaml(step.captured as Captured)), step.key).toBe(
        text,
      );
    }
  });
});

// En CI, el paso "Comprobar las salidas capturadas" del workflow ya hace esta comparación sin nada más
// corriendo. Aquí correría en paralelo con sqlserver-lessons.test.ts, que llena la caché de planes y
// las DMV del mismo servidor, y los pasos de Query Store y DMV darían otros conteos.
describe.skipIf(!connectionString() || process.env['CI'] === 'true')(
  'los pasos capturados contra un SQL Server de verdad',
  () => {
    it('dan lo mismo que lo grabado (node scripts/sqlserver-capture.mjs --check)', () => {
      const { ok, lines } = capture({ check: true });
      expect(lines.join('\n')).toContain('SQL Server');
      expect(ok, lines.join('\n')).toBe(true);
    }, 300_000);
  },
);
