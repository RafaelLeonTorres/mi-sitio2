// El worker de TypeScript visto desde la página: manda los archivos de un paso y espera lo compilado.
// Usa lo común de los motores (shared/engine.ts): una petición a la vez y un límite de tiempo.

import { EngineError, WorkerEngine, type Phase } from '../../../shared/engine';
import type { CompileRequest, CompileResult } from './protocol';

export type CompilerRequest =
  | { readonly type: 'warm'; readonly id: number; readonly assets: string }
  | {
      readonly type: 'compile';
      readonly id: number;
      readonly assets: string;
      readonly compile: CompileRequest;
    };

export type CompilerReply =
  | { readonly type: 'ready' | 'done'; readonly id: number }
  | { readonly type: 'compiled'; readonly id: number; readonly result: CompileResult }
  | { readonly type: 'error'; readonly id: number; readonly message: string };

export class AngularCompiler extends WorkerEngine<CompilerRequest, CompilerReply> {
  async compile(
    request: CompileRequest,
    onProgress?: (phase: Phase) => void,
  ): Promise<CompileResult> {
    let result: CompileResult | undefined;
    await this.request(
      (id) => ({ type: 'compile', id, assets: this.options.assets, compile: request }),
      {
        onLoading: () => onProgress?.('loading'),
        onCode: () => undefined,
        onReply: (reply) => {
          if (reply.type === 'compiled') result = reply.result;
        },
        onTimeout: () => undefined,
      },
    );
    if (!result) throw new EngineError('El compilador no respondió.');
    return result;
  }
}
