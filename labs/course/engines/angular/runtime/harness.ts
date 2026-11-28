// El arnés: carga los módulos compilados del paso, arranca la aplicación de Angular (o corre el
// programa de TypeScript) y hace sus revisiones. Corre dentro del iframe de la lección (main.ts) y en
// las pruebas de lecciones, sobre jsdom; las bibliotecas se le pasan (libraries.ts).

import type * as Common from '@angular/common';
import type * as Http from '@angular/common/http';
import type * as Core from '@angular/core';
import type * as Platform from '@angular/platform-browser';
import type * as Routing from '@angular/router';
import type * as Rx from 'rxjs';
import type {
  Check,
  CheckOutcome,
  Failure,
  LogEntry,
  RunError,
  RunRequest,
  RunResult,
} from '../protocol';
import { MockServer, mockBackend } from './backend';
import { captureConsole, ConsoleLog, inspect } from './console';
import { evaluateRender, perform } from './dom';
import { memoryLocation, type MemoryLocation } from './location';

export type Libraries = Readonly<Record<string, unknown>>;

export interface RunOptions {
  readonly onLog?: (entry: LogEntry) => void;
  /** La dirección del enrutador cada vez que cambia. */
  readonly onUrl?: (url: string) => void;
}

export interface RunHandle {
  readonly result: RunResult;
  readonly console: ConsoleLog;
  /** Quita la aplicación y deja la consola como estaba (las pruebas corren varias en una página). */
  destroy(): void;
}

/** Lo más que espera una revisión a que se cumpla, si no dice otra cosa. */
const WITHIN_MS = 1000;
const STABLE_MS = 1000;
const IDLE_MS = 3000;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Un error del curso, que la lección explica en su idioma. */
function courseError(name: string, message: string): Error {
  return Object.assign(new Error(message), { name });
}

function describe(error: unknown): RunError {
  if (error instanceof Error) return { name: error.name, message: error.message };
  return { name: 'Error', message: inspect(error) };
}

/** `./user.service` desde `app` es `user.service`. */
function resolveFile(from: string, specifier: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of specifier.split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/').replace(/\.(ts|js)$/, '');
}

/** Los temporizadores del programa, para esperar a que terminen y cortarlos al final. */
function trackTimers(onError: (error: unknown) => void) {
  const pending = new Set<ReturnType<typeof setTimeout>>();
  const intervals = new Set<ReturnType<typeof setInterval>>();
  return {
    // Los intervalos no se esperan, pero se cortan al quitar la aplicación.
    repeat: (callback: (...args: unknown[]) => void, ms = 0, ...args: unknown[]) => {
      const id = setInterval(() => {
        try {
          callback(...args);
        } catch (error) {
          onError(error);
        }
      }, ms);
      intervals.add(id);
      return id;
    },
    stop: (id: ReturnType<typeof setInterval>) => {
      clearInterval(id);
      intervals.delete(id);
    },
    set: (callback: (...args: unknown[]) => void, ms = 0, ...args: unknown[]) => {
      const id = setTimeout(
        () => {
          pending.delete(id);
          try {
            callback(...args);
          } catch (error) {
            onError(error);
          }
        },
        Math.min(ms, 10_000),
      );
      pending.add(id);
      return id;
    },
    clear: (id: ReturnType<typeof setTimeout>) => {
      clearTimeout(id);
      pending.delete(id);
    },
    async idle(): Promise<void> {
      const start = Date.now();
      do await delay(5);
      while (pending.size > 0 && Date.now() - start < IDLE_MS);
    },
    dispose() {
      for (const id of pending) clearTimeout(id);
      pending.clear();
      for (const id of intervals) clearInterval(id);
      intervals.clear();
    },
  };
}

function loader(request: RunRequest, libraries: Libraries, timers: ReturnType<typeof trackTimers>) {
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  const load = (key: string): Record<string, unknown> => {
    const cached = cache.get(key);
    if (cached) return cached.exports;
    const code = request.modules[key];
    if (code === undefined) throw courseError('CourseImportError', `./${key}`);
    const module = { exports: {} as Record<string, unknown> };
    cache.set(key, module);
    const body = new Function(
      'require',
      'exports',
      'module',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      `${code}\n//# sourceURL=course/${key}.js`,
    ) as (...args: unknown[]) => void;
    body(
      (specifier: string) => {
        if (specifier.startsWith('.')) {
          const target = resolveFile(key, specifier);
          if (!(target in request.modules)) throw courseError('CourseImportError', specifier);
          return load(target);
        }
        if (Object.hasOwn(libraries, specifier)) return libraries[specifier];
        throw courseError('CoursePackageError', specifier);
      },
      module.exports,
      module,
      timers.set,
      timers.clear,
      timers.repeat,
      timers.stop,
    );
    return module.exports;
  };
  return load;
}

/** Corre un paso. Los errores de arranque quedan en `result.error`; no lanza. */
export async function run(
  request: RunRequest,
  libraries: Libraries,
  options: RunOptions = {},
): Promise<RunHandle> {
  const log = new ConsoleLog(options.onLog);
  const restore = captureConsole(console, log);
  const report = (error: unknown) => log.add('error', [error]);
  const onError = (event: ErrorEvent) => {
    report(event.error ?? event.message);
    event.preventDefault();
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    report(event.reason);
    event.preventDefault();
  };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  // Un error de un observable que nadie atiende (RxJS lo relanzaría más tarde) va a la consola.
  const rxjs = libraries['rxjs'] as typeof Rx | undefined;
  if (rxjs) rxjs.config.onUnhandledError = report;
  let thrown: unknown;
  const timers = trackTimers((error) => {
    thrown ??= error;
    report(error);
  });
  const cleanups: (() => void)[] = [
    () => window.removeEventListener('error', onError),
    () => window.removeEventListener('unhandledrejection', onRejection),
    () => timers.dispose(),
    restore,
  ];
  const handle = (result: RunResult): RunHandle => ({
    result,
    console: log,
    destroy: () => {
      for (const cleanup of cleanups.splice(0).reverse()) {
        try {
          cleanup();
        } catch (error) {
          report(error);
        }
      }
    },
  });
  const load = loader(request, libraries, timers);

  if (request.mode === 'typescript') {
    const expectsError = request.checks.some((check) => check.throws !== undefined);
    try {
      load(request.entry);
      await timers.idle();
    } catch (error) {
      thrown = error;
      // La lección ya muestra el error; en la consola solo se repite si el paso lo esperaba.
      if (expectsError) report(error);
    }
    const checks = await runChecks(request.checks, (check) =>
      Promise.resolve(checkProgram(check, log, thrown)),
    );
    return handle({
      checks,
      ...(thrown !== undefined && !expectsError ? { error: describe(thrown) } : {}),
    });
  }

  // Un enlace o un formulario sin Angular no deben sacar la vista previa de la aplicación.
  const stayLink = (event: Event) => {
    if (!event.defaultPrevented && (event.target as Element | null)?.closest?.('a[href]'))
      event.preventDefault();
  };
  const stayForm = (event: Event) => event.preventDefault();
  window.addEventListener('click', stayLink);
  window.addEventListener('submit', stayForm);
  cleanups.push(
    () => window.removeEventListener('click', stayLink),
    () => window.removeEventListener('submit', stayForm),
  );

  let app: Started;
  try {
    app = await start(request, libraries, load, log, options, cleanups);
  } catch (error) {
    // No se escribe en la consola: la lección muestra el error, y Angular ya escribe los suyos.
    return handle({ checks: [], error: describe(error) });
  }
  const checks = await runChecks(request.checks, (check) => checkApp(check, app, log));
  return handle({ checks });
}

/** Las revisiones en orden, hasta la primera que falla. */
async function runChecks(
  checks: readonly Check[],
  one: (check: Check) => Promise<Failure | null>,
): Promise<CheckOutcome[]> {
  const outcomes: CheckOutcome[] = [];
  for (const [index, check] of checks.entries()) {
    const failure = await one(check);
    outcomes.push(failure ? { index, passed: false, failure } : { index, passed: true });
    if (failure) break;
  }
  return outcomes;
}

function checkProgram(check: Check, log: ConsoleLog, thrown: unknown): Failure | null {
  if (check.throws !== undefined) {
    if (thrown === undefined) return { kind: 'throws', expected: check.throws };
    const { name, message } = describe(thrown);
    return name === check.throws || message.includes(check.throws)
      ? null
      : { kind: 'throws', expected: check.throws, actual: `${name}: ${message}` };
  }
  if (thrown !== undefined) return { kind: 'error', actual: describe(thrown).message };
  const stdout = log.stdout();
  if (check.stdout !== undefined && stdout !== check.stdout)
    return { kind: 'stdout', expected: check.stdout, actual: stdout };
  if (check.contains !== undefined && !stdout.includes(check.contains))
    return { kind: 'stdoutContains', expected: check.contains, actual: stdout };
  if (check.console) return checkConsole(check, log);
  return null;
}

function checkConsole(check: Check, log: ConsoleLog): Failure | null {
  const expected = check.console!;
  const messages = log.entries.filter(
    ({ level }) => level === 'log' || level === 'info' || level === 'debug',
  );
  if (expected.errors === 'none') {
    const [first] = log.errors();
    if (first) return { kind: 'consoleErrors', actual: first.text };
  }
  if (expected.logs !== undefined) {
    const texts = messages.map(({ text }) => text);
    if (JSON.stringify(texts) !== JSON.stringify(expected.logs))
      return {
        kind: 'consoleLogs',
        expected: expected.logs.join('\n'),
        actual: texts.join('\n'),
      };
  }
  if (
    expected.contains !== undefined &&
    !log.entries.some(({ text }) => text.includes(expected.contains!))
  )
    return { kind: 'consoleContains', expected: expected.contains };
  if (
    expected.error !== undefined &&
    !log.entries.some(
      ({ level, text }) =>
        (level === 'error' || level === 'warn') && text.includes(expected.error!),
    )
  )
    return { kind: 'consoleError', expected: expected.error };
  return null;
}

interface Started {
  readonly app: Core.ApplicationRef;
  readonly server: MockServer | null;
  readonly location: MemoryLocation | null;
  readonly libraries: Libraries;
  settle(): Promise<void>;
}

async function start(
  request: RunRequest,
  libraries: Libraries,
  load: (key: string) => Record<string, unknown>,
  log: ConsoleLog,
  options: RunOptions,
  cleanups: (() => void)[],
): Promise<Started> {
  const core = libraries['@angular/core'] as typeof Core;
  const platform = libraries['@angular/platform-browser'] as typeof Platform;
  const common = libraries['@angular/common'] as typeof Common | undefined;
  const http = libraries['@angular/common/http'] as typeof Http | undefined;
  const rx = libraries['rxjs'] as typeof Rx | undefined;

  const exports = load(request.entry);
  const component = (exports['App'] ?? exports['default']) as Core.Type<unknown> | undefined;
  if (typeof component !== 'function') throw courseError('CourseEntryError', `${request.entry}.ts`);
  await core.ɵresolveComponentResources((url) => {
    const name = url.replace(/^\.\//, '');
    const text = request.resources[name];
    return text === undefined
      ? Promise.reject(courseError('CourseImportError', url))
      : Promise.resolve(text);
  });
  const mirror = core.reflectComponentType(component);
  if (!mirror) throw courseError('CourseEntryError', `${request.entry}.ts`);

  const config =
    (exports['appConfig'] as Core.ApplicationConfig | undefined) ??
    ('app.config' in request.modules
      ? (load('app.config')['appConfig'] as Core.ApplicationConfig | undefined)
      : undefined);

  const providers: (Core.Provider | Core.EnvironmentProviders)[] = [
    core.provideZonelessChangeDetection(),
    ...(config?.providers ?? []),
    {
      provide: core.ErrorHandler,
      useValue: { handleError: (e: unknown) => log.add('error', [e]) },
    },
  ];
  let location: MemoryLocation | null = null;
  if (common) {
    location = memoryLocation(common, request.url ?? '/', (url) => options.onUrl?.(url));
    providers.push(
      { provide: common.LocationStrategy, useValue: location.strategy },
      { provide: common.APP_BASE_HREF, useValue: '/' },
    );
  }
  let server: MockServer | null = null;
  if (http && rx) {
    server = new MockServer(request.backend);
    providers.push({ provide: http.HttpBackend, useValue: mockBackend(server, http, rx) });
  }

  const host = hostFor(mirror.selector);
  document.body.append(host);
  cleanups.push(() => host.remove());
  const app = await platform.bootstrapApplication(component, { providers });
  cleanups.push(() => app.destroy());

  const settle = async () => {
    await Promise.race([app.whenStable(), delay(STABLE_MS)]);
    await delay(0);
  };
  // Sin esperar a que lleguen los datos: las revisiones pueden pedir el estado de carga, y esperan
  // lo que haga falta antes de cada interacción.
  await delay(0);
  options.onUrl?.(location?.url() ?? '/');
  return { app, server, location, libraries, settle };
}

/** El elemento donde arranca la aplicación, según su selector (`app-root`). */
function hostFor(selector: string): Element {
  const [first = 'app-root'] = selector.split(',');
  const tag = /^[a-z][a-z0-9-]*/i.exec(first.trim())?.[0] ?? 'div';
  const element = document.createElement(tag);
  for (const [, name, value] of first.matchAll(/\[([\w-]+)(?:=([^\]]*))?\]/g))
    element.setAttribute(name!, value ?? '');
  return element;
}

/** Repite `evaluate` hasta que no haya falla o pase el tiempo. */
async function poll(
  evaluate: () => Failure | null,
  within: number,
  settle: () => Promise<void>,
): Promise<Failure | null> {
  const start = Date.now();
  for (;;) {
    const failure = evaluate();
    if (!failure || Date.now() - start >= within) return failure;
    await delay(20);
    await settle();
  }
}

async function checkApp(check: Check, started: Started, log: ConsoleLog): Promise<Failure | null> {
  const { settle } = started;
  const within = check.within ?? WITHIN_MS;
  if (check.interact) {
    await settle();
    for (const action of check.interact) {
      if ('wait' in action) await delay(action.wait);
      else if ('navigate' in action) {
        const routing = started.libraries['@angular/router'] as typeof Routing;
        await started.app.injector.get(routing.Router).navigateByUrl(action.navigate);
      } else if ('back' in action) {
        const common = started.libraries['@angular/common'] as typeof Common;
        started.app.injector.get(common.Location).back();
      } else {
        const failure = perform(document, action);
        if (failure) return failure;
      }
      await settle();
    }
    return null;
  }
  // Lo que pide que algo no esté se comprueba después de dar tiempo a que aparezca.
  const absent =
    check.render?.count === 0 ||
    check.render?.visible === false ||
    check.console?.errors === 'none' ||
    check.requests?.count !== undefined;
  if (absent) {
    await delay(Math.min(within, 60));
    await settle();
  }
  const time = absent ? 0 : within;
  if (check.render) return poll(() => evaluateRender(document, check.render!), time, settle);
  if (check.console) return poll(() => checkConsole(check, log), time, settle);
  if (check.url !== undefined)
    return poll(
      () => {
        const url = started.location?.url() ?? '/';
        return url === check.url ? null : { kind: 'url', expected: check.url!, actual: url };
      },
      time,
      settle,
    );
  if (check.requests) {
    const wanted = check.requests;
    return poll(
      () => {
        const found = started.server?.matching(wanted).length ?? 0;
        const ok = wanted.count === undefined ? found > 0 : found === wanted.count;
        if (ok) return null;
        const made = (started.server?.requests ?? []).map((r) => `${r.method} ${r.url}`);
        return {
          kind: wanted.count === undefined ? 'request' : 'requestCount',
          expected: `${(wanted.method ?? 'GET').toUpperCase()} ${wanted.url}`,
          actual: made.join(', '),
          ...(wanted.count === undefined ? {} : { name: String(wanted.count) }),
        };
      },
      time,
      settle,
    );
  }
  return null;
}
