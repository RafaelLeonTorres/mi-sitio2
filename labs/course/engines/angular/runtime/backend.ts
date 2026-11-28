// El servidor simulado de los ejercicios: responde al HttpClient dentro del iframe, sin red, con las
// rutas del paso (respuestas fijas o colecciones que se listan, agregan, cambian y borran), con
// latencia y con errores. Anota cada petición para que las revisiones puedan pedirla.

import type { HttpBackend, HttpEvent, HttpRequest } from '@angular/common/http';
import type * as Http from '@angular/common/http';
import type { Observable } from 'rxjs';
import type * as Rx from 'rxjs';
import type { Backend, RequestCheck, Route } from '../protocol';

export interface RecordedRequest {
  readonly method: string;
  /** La ruta, sin la consulta. */
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

interface Response {
  readonly status: number;
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly delay: number;
}

const STATUS_TEXT: Readonly<Record<number, string>> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Content',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

const DEFAULT_DELAY = 20;

/** Si la ruta sirve para esa dirección; devuelve sus parámetros (`:id`). */
export function matchPath(pattern: string, url: string): Record<string, string> | null {
  const expected = pattern.split('/').filter(Boolean);
  const actual = url.split('/').filter(Boolean);
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (const [i, part] of expected.entries()) {
    const value = decodeURIComponent(actual[i]!);
    if (part.startsWith(':')) params[part.slice(1)] = value;
    else if (part !== value) return null;
  }
  return params;
}

type Item = Record<string, unknown>;

const copy = <T>(value: T): T => (value === undefined ? value : structuredClone(value));

/** El estado del servidor de una ejecución: sus colecciones y las peticiones que recibió. */
export class MockServer {
  readonly requests: RecordedRequest[] = [];
  private readonly data: Record<string, Item[]>;
  private readonly failures = new Map<Route, number>();

  constructor(private readonly spec: Backend = { routes: [] }) {
    this.data = copy(spec.data ?? {}) as Record<string, Item[]>;
  }

  /** La respuesta a una petición, sin esperar la latencia. */
  respond(request: RecordedRequest): Response {
    this.requests.push(request);
    const delay = this.spec.delay ?? DEFAULT_DELAY;
    const missing = (message: string): Response => ({
      status: 404,
      body: { message },
      headers: {},
      delay,
    });
    for (const route of this.spec.routes) {
      const method = route.method?.toUpperCase();
      if (route.collection) {
        if (method && method !== request.method) continue;
        const list = matchPath(route.path, request.url);
        const item = list ? null : matchPath(`${route.path}/:id`, request.url);
        if (!list && !item) continue;
        return this.withFailure(
          route,
          this.collection(route.collection, request, item?.['id']),
          delay,
        );
      }
      if ((method ?? 'GET') !== request.method) continue;
      if (!matchPath(route.path, request.url)) continue;
      const status = route.status ?? 200;
      return this.withFailure(
        route,
        { status, body: copy(route.body) ?? null, headers: route.headers ?? {}, delay },
        delay,
      );
    }
    return missing(`No route for ${request.method} ${request.url}`);
  }

  /** Aplica `fail` (las primeras peticiones fallan) y la latencia de la ruta. */
  private withFailure(route: Route, response: Response, delay: number): Response {
    const wait = route.delay ?? delay;
    if (route.fail !== undefined) {
      const used = this.failures.get(route) ?? 0;
      if (used < route.fail) {
        this.failures.set(route, used + 1);
        const status = route.status && route.status >= 400 ? route.status : 500;
        return { status, body: { message: STATUS_TEXT[status] }, headers: {}, delay: wait };
      }
      return { ...response, status: response.status >= 400 ? 200 : response.status, delay: wait };
    }
    return { ...response, delay: wait };
  }

  private collection(name: string, request: RecordedRequest, id: string | undefined): Response {
    const items = (this.data[name] ??= []);
    const reply = (status: number, body: unknown): Response => ({
      status,
      body: copy(body),
      headers: {},
      delay: DEFAULT_DELAY,
    });
    const index = id === undefined ? -1 : items.findIndex((item) => String(item['id']) === id);
    if (id !== undefined && index < 0) return reply(404, { message: `Not found: ${name}/${id}` });
    switch (request.method) {
      case 'GET': {
        if (id !== undefined) return reply(200, items[index]);
        const { q, ...filters } = request.params;
        const found = items.filter(
          (item) =>
            Object.entries(filters).every(([key, value]) => String(item[key]) === value) &&
            (!q ||
              Object.values(item).some(
                (value) =>
                  typeof value === 'string' && value.toLowerCase().includes(q.toLowerCase()),
              )),
        );
        return reply(200, found);
      }
      case 'POST': {
        const next = items.reduce((max, item) => Math.max(max, Number(item['id']) || 0), 0) + 1;
        const created = { ...(request.body as Item), id: next };
        items.push(created);
        return reply(201, created);
      }
      case 'PUT':
      case 'PATCH': {
        const base = request.method === 'PATCH' ? items[index]! : { id: items[index]!['id'] };
        items[index] = { ...base, ...(request.body as Item), id: items[index]!['id'] };
        return reply(200, items[index]);
      }
      case 'DELETE': {
        items.splice(index, 1);
        return reply(204, null);
      }
      default:
        return reply(404, { message: `Method not supported: ${request.method}` });
    }
  }

  /** Si se hizo la petición que pide una revisión (`count`: cuántas veces). */
  matching(check: RequestCheck): RecordedRequest[] {
    const same = (
      expected: Readonly<Record<string, string>> | undefined,
      actual: Readonly<Record<string, string>>,
      lower = false,
    ) =>
      Object.entries(expected ?? {}).every(
        ([key, value]) => actual[lower ? key.toLowerCase() : key] === value,
      );
    return this.requests.filter(
      (request) =>
        request.url === check.url &&
        request.method === (check.method ?? 'GET').toUpperCase() &&
        same(check.params, request.params) &&
        same(check.headers, request.headers, true) &&
        (check.body === undefined || JSON.stringify(check.body) === JSON.stringify(request.body)),
    );
  }
}

function record(request: HttpRequest<unknown>): RecordedRequest {
  const [url = '', query = ''] = request.urlWithParams.split('?');
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(query))
    params[key] = key in params ? `${params[key]},${value}` : value;
  const headers: Record<string, string> = {};
  for (const key of request.headers.keys())
    headers[key.toLowerCase()] = request.headers.getAll(key)?.join(',') ?? '';
  return {
    method: request.method.toUpperCase(),
    url: url.replace(/^https?:\/\/[^/]+/, ''),
    params,
    headers,
    body: copy(request.body),
  };
}

/** El `HttpBackend` que responde con el servidor simulado, con su latencia. */
export function mockBackend(server: MockServer, http: typeof Http, rx: typeof Rx): HttpBackend {
  return {
    handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
      return new rx.Observable<HttpEvent<unknown>>((subscriber) => {
        const response = server.respond(record(request));
        const timer = setTimeout(() => {
          const options = {
            status: response.status,
            statusText: STATUS_TEXT[response.status] ?? 'Unknown Error',
            url: request.urlWithParams,
            headers: new http.HttpHeaders(response.headers),
          };
          subscriber.next({ type: http.HttpEventType.Sent });
          if (response.status >= 400) {
            subscriber.error(new http.HttpErrorResponse({ ...options, error: response.body }));
            return;
          }
          subscriber.next(new http.HttpResponse({ ...options, body: response.body }));
          subscriber.complete();
        }, response.delay);
        return () => clearTimeout(timer);
      });
    },
  };
}
