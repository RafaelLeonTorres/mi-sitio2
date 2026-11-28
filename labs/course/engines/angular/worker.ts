// El worker del curso de Angular: TypeScript 6 compila los archivos del paso (compile.ts) fuera del
// hilo de la página. Las bibliotecas de tipos (ts-lib.json) se descargan solo para los ejercicios que
// revisan tipos. Responde con los mensajes de WorkerEngine (shared/engine.ts).

import { compileStep, type Libs } from './compile';
import type { CompilerReply, CompilerRequest } from './client';

let libs: Promise<Libs> | undefined;

function loadLibs(assets: string): Promise<Libs> {
  libs ??= fetch(`${assets}ts-lib.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`ts-lib.json: ${response.status}`);
      return response.json() as Promise<Libs>;
    })
    .catch((error: unknown) => {
      libs = undefined;
      throw error;
    });
  return libs;
}

const reply = (message: CompilerReply) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<CompilerRequest>) => {
  const request = event.data;
  const { id } = request;
  try {
    if (request.type === 'compile') {
      const types = request.compile.typeCheck ? await loadLibs(request.assets) : undefined;
      reply({ type: 'ready', id });
      reply({ type: 'compiled', id, result: compileStep(request.compile, types) });
    } else {
      reply({ type: 'ready', id });
    }
    reply({ type: 'done', id });
  } catch (error) {
    reply({ type: 'error', id, message: error instanceof Error ? error.message : String(error) });
  }
};
