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

if (boot) {
  const send = (message: FrameMessage) => boot.port.postMessage(message);
  // Un enlace o un formulario sin Angular no deben sacar la vista previa de la aplicación.
  window.addEventListener('click', (event) => {
    if (!event.defaultPrevented && (event.target as Element | null)?.closest?.('a[href]'))
      event.preventDefault();
  });
  window.addEventListener('submit', (event) => event.preventDefault());
  send({ type: 'ready' });
  run(boot.request, LIBRARIES, {
    onLog: (entry) => send({ type: 'log', entry }),
    onUrl: (url) => send({ type: 'url', url }),
  }).then(
    ({ result }) => send({ type: 'result', result }),
    (error: unknown) => send({ type: 'fail', message: String(error) }),
  );
}
