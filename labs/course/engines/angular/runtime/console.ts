// La consola de la aplicación del visitante: lo que se escribe con console.log (y los errores de
// Angular y del programa), con los objetos escritos como en Node, para que los ejemplos y las
// revisiones digan lo mismo en el navegador y en las pruebas.

import type { LogEntry, LogLevel } from '../protocol';

/** Lo más que guarda la consola de una ejecución. */
export const MAX_ENTRIES = 200;
const MAX_DEPTH = 3;

/** Los avisos de Angular que no dicen nada del código del visitante. */
const NOISE = ['Angular is running in development mode', 'Angular hydrated'];

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

const quote = (text: string) =>
  `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')}'`;

/** Un valor como lo escribe Node (`util.inspect`), en una sola línea. */
export function inspect(value: unknown, depth = 0, seen: Set<unknown> = new Set()): string {
  if (typeof value === 'string') return depth === 0 ? value : quote(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') {
    const source = Function.prototype.toString.call(value);
    if (source.startsWith('class ')) return `[class ${value.name || '(anonymous)'}]`;
    return value.name ? `[Function: ${value.name}]` : '[Function (anonymous)]';
  }
  if (typeof value !== 'object' || value === null) return String(value);
  if (value instanceof Error) {
    const text = value.message ? `${value.name}: ${value.message}` : value.name;
    return depth === 0 ? text : `[${text}]`;
  }
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (value instanceof Promise) return 'Promise {}';
  if (typeof Node !== 'undefined' && value instanceof Node)
    return value instanceof Element ? `<${value.tagName.toLowerCase()}>` : value.nodeName;
  if (seen.has(value)) return '[Circular]';
  const list = Array.isArray(value);
  if (depth >= MAX_DEPTH) return list ? '[Array]' : '[Object]';
  seen.add(value);
  const next = (item: unknown) => inspect(item, depth + 1, seen);
  let text: string;
  if (list) {
    text = value.length === 0 ? '[]' : `[ ${value.map(next).join(', ')} ]`;
  } else if (value instanceof Map) {
    const entries = [...value].map(([key, item]) => `${next(key)} => ${next(item)}`);
    text = `Map(${value.size}) ${entries.length ? `{ ${entries.join(', ')} }` : '{}'}`;
  } else if (value instanceof Set) {
    const items = [...value].map(next);
    text = `Set(${value.size}) ${items.length ? `{ ${items.join(', ')} }` : '{}'}`;
  } else {
    const prototype = Object.getPrototypeOf(value) as { constructor?: { name?: string } } | null;
    const name = prototype && prototype !== Object.prototype ? prototype.constructor?.name : '';
    const entries = Object.entries(value).map(
      ([key, item]) => `${IDENTIFIER.test(key) ? key : quote(key)}: ${next(item)}`,
    );
    const body = entries.length ? `{ ${entries.join(', ')} }` : '{}';
    text = name && name !== 'Object' ? `${name} ${body}` : body;
  }
  seen.delete(value);
  return text;
}

export const formatArgs = (args: readonly unknown[]): string =>
  args.map((arg) => inspect(arg)).join(' ');

/** Lo que recoge la consola de una ejecución; avisa de cada mensaje a `sink`. */
export class ConsoleLog {
  readonly entries: LogEntry[] = [];

  constructor(private readonly sink: (entry: LogEntry) => void = () => undefined) {}

  add(level: LogLevel, args: readonly unknown[]): void {
    const text = formatArgs(args);
    if (NOISE.some((noise) => text.includes(noise))) return;
    if (this.entries.length >= MAX_ENTRIES) return;
    const entry = { level, text };
    this.entries.push(entry);
    this.sink(entry);
  }

  /** Lo que imprimió el programa, como la salida de un programa de consola. */
  stdout(): string {
    return this.entries
      .filter(({ level }) => level === 'log' || level === 'info' || level === 'debug')
      .map(({ text }) => `${text}\n`)
      .join('');
  }

  errors(): LogEntry[] {
    return this.entries.filter(({ level }) => level === 'error');
  }
}

/** Manda a `log` lo que se escriba en `target`; devuelve la función que lo deja como estaba. */
export function captureConsole(target: Console, log: ConsoleLog): () => void {
  const levels: LogLevel[] = ['log', 'info', 'warn', 'error', 'debug'];
  const record = target as unknown as Record<string, (...args: unknown[]) => void>;
  const originals = new Map<string, (...args: unknown[]) => void>();
  const replace = (name: string, level: LogLevel) => {
    originals.set(name, record[name]!);
    record[name] = (...args: unknown[]) => log.add(level, args);
  };
  for (const level of levels) replace(level, level);
  replace('table', 'log');
  replace('trace', 'log');
  return () => {
    for (const [name, original] of originals) record[name] = original;
  };
}
