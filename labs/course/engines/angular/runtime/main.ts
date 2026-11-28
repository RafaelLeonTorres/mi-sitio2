// Lo que corre dentro del iframe de la vista previa: recibe de la página (window.__courseRun) los
// módulos compilados y las revisiones, corre el arnés y le cuenta por su puerto lo que pasa.
// scripts/angular-runtime.mjs lo empaqueta, con Angular, en assets/labs/angular/sandbox.js.

import type { FrameMessage, RunRequest } from '../protocol';
import { run } from './harness';
import { LIBRARIES } from './libraries';

interface Boot {
  readonly request: RunRequest;
  readonly port: MessagePort;
}

const boot = (window as unknown as { __courseRun?: Boot }).__courseRun;

/**
 * Un iframe recién creado mide 0×0 un momento, hasta que el navegador le manda su tamaño; antes de
 * eso nada se puede enfocar ni medir.
 */
async function sized(limit = 1000): Promise<void> {
  const start = Date.now();
  while (innerWidth === 0 && Date.now() - start < limit)
    await new Promise((resolve) => setTimeout(resolve, 5));
}

async function start({ request, port }: Boot): Promise<void> {
  const send = (message: FrameMessage) => port.postMessage(message);
  send({ type: 'ready' });
  try {
    if (request.mode === 'component') await sized();
    const { result } = await run(request, LIBRARIES, {
      onLog: (entry) => send({ type: 'log', entry }),
      onUrl: (url) => send({ type: 'url', url }),
    });
    send({ type: 'result', result });
  } catch (error) {
    send({ type: 'fail', message: String(error) });
  }
}

if (boot) void start(boot);
