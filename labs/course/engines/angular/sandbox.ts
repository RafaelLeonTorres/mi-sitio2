// La vista previa vista desde la lección: cada ejecución usa un iframe nuevo, sin origen
// (`sandbox="allow-scripts"`), con una política que no deja salir a la red. La página descarga una vez
// el paquete con Angular y el arnés (sandbox.js) y se lo manda a cada iframe junto con el código.

import type { FrameMessage, LogEntry, RunRequest, RunResult } from './protocol';

export interface SandboxHandlers {
  readonly onLog: (entry: LogEntry) => void;
  readonly onUrl: (url: string) => void;
}

export interface SandboxOptions {
  /** La dirección de sandbox.js. */
  readonly runtime: string;
  /** Dónde va el iframe. */
  readonly host: HTMLElement;
  /** El nombre accesible del iframe. */
  readonly title: string;
  readonly fetchText?: (url: string) => Promise<string>;
  /** Cuánto puede tardar en cargar Angular dentro del iframe, y en correr el paso. */
  readonly readyMs?: number;
  readonly runMs?: number;
}

/** La vista previa no respondió (casi siempre, un ciclo que no termina) o falló al arrancar. */
export class SandboxError extends Error {
  constructor(
    readonly reason: 'timeout' | 'failed',
    message: string,
  ) {
    super(message);
  }
}

/** Sin red ni recursos de otros sitios: solo lo que la lección manda. */
export const POLICY =
  "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'";

/** Recibe el paquete y el código de la lección, una sola vez, y los corre. */
const BOOTSTRAP = `addEventListener('message', function start(event) {
  if (event.source !== parent || !event.data || event.data.type !== 'course-run') return;
  removeEventListener('message', start);
  var port = event.ports[0];
  window.__courseRun = { request: event.data.request, port: port };
  var failed = function (error) { port.postMessage({ type: 'fail', message: String(error.message) }); };
  addEventListener('error', failed);
  var script = document.createElement('script');
  script.textContent = event.data.runtime;
  document.head.appendChild(script);
  removeEventListener('error', failed);
});`;

/** Los colores de la lección (tema claro u oscuro) para la vista previa, y estilos sobrios. */
export function themeStyle(element: Element): string {
  const css = element.ownerDocument.defaultView!.getComputedStyle(element);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const scheme = css.colorScheme?.includes('dark') ? 'dark' : 'light';
  return [
    `:root{color-scheme:${scheme}}`,
    `body{margin:0;padding:12px;font:15px/1.5 system-ui,sans-serif;`,
    `color:${read('--ink', '#1b1733')};background:${read('--surface', '#ffffff')}}`,
    `button,input,select,textarea{font:inherit}`,
    `a{color:${read('--accent', '#512bd4')}}`,
    `table{border-collapse:collapse}th,td{padding:4px 8px;border:1px solid ${read('--line', '#ccc')}}`,
  ].join('');
}

export function sandboxPage(style: string): string {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`,
    `<style>${style}</style></head><body>`,
    `<script>${BOOTSTRAP}</script></body></html>`,
  ].join('');
}

export class Sandbox {
  private source: Promise<string> | undefined;
  private port: MessagePort | undefined;
  private keeper: HTMLIFrameElement | undefined;
  loaded = false;

  constructor(private readonly options: SandboxOptions) {}

  /**
   * Un iframe vacío y oculto que mantiene vivo el proceso aislado de las vistas previas: sin él, cada
   * ejecución esperaría a que el navegador arranque otro (cerca de un segundo en Chrome).
   */
  private keepAlive(): void {
    if (this.keeper?.isConnected) return;
    const { host } = this.options;
    const frame = host.ownerDocument.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('title', '');
    frame.className = 'cs-keeper';
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
    frame.srcdoc = '<!doctype html>';
    host.ownerDocument.body.append(frame);
    this.keeper = frame;
  }

  /** Descarga el paquete de Angular una vez; si falla, la siguiente vez lo intenta de nuevo. */
  load(): Promise<string> {
    this.keepAlive();
    const fetchText =
      this.options.fetchText ??
      (async (url: string) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return response.text();
      });
    this.source ??= fetchText(this.options.runtime).then(
      (text) => {
        this.loaded = true;
        return text;
      },
      (error: unknown) => {
        this.source = undefined;
        throw error;
      },
    );
    return this.source;
  }

  /** Quita la vista previa. */
  clear(): void {
    this.port?.close();
    this.port = undefined;
    this.options.host.replaceChildren();
  }

  async run(request: RunRequest, handlers: SandboxHandlers): Promise<RunResult> {
    const runtime = await this.load();
    this.clear();
    const frame = this.options.host.ownerDocument.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.setAttribute('title', this.options.title);
    frame.className = 'cs-frame';
    frame.srcdoc = sandboxPage(themeStyle(this.options.host));
    const loaded = new Promise((resolve) =>
      frame.addEventListener('load', resolve, { once: true }),
    );
    this.options.host.append(frame);
    await loaded;

    const channel = new MessageChannel();
    this.port = channel.port1;
    return new Promise<RunResult>((resolve, reject) => {
      // Un código que no termina deja ocupado el proceso: también se quita el iframe de reserva, y
      // la siguiente ejecución arranca uno nuevo.
      const expire = () => {
        this.clear();
        this.keeper?.remove();
        this.keeper = undefined;
        reject(new SandboxError('timeout', 'La vista previa no respondió.'));
      };
      let timer = setTimeout(expire, this.options.readyMs ?? 15_000);
      channel.port1.onmessage = (event: MessageEvent<FrameMessage>) => {
        const message = event.data;
        if (message.type === 'ready') {
          clearTimeout(timer);
          timer = setTimeout(expire, this.options.runMs ?? 10_000);
        } else if (message.type === 'log') handlers.onLog(message.entry);
        else if (message.type === 'url') handlers.onUrl(message.url);
        else if (message.type === 'result') {
          clearTimeout(timer);
          resolve(message.result);
        } else if (message.type === 'fail') {
          clearTimeout(timer);
          reject(new SandboxError('failed', message.message));
        }
      };
      frame.contentWindow?.postMessage({ type: 'course-run', runtime, request }, '*', [
        channel.port2,
      ]);
    });
  }
}
