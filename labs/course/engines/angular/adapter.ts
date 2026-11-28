// El adaptador de Angular del curso: compila los archivos del paso en el worker de TypeScript, corre
// la aplicación (o el programa) en la vista previa y arma la consola. Ejecutar muestra la aplicación;
// Enviar además hace las revisiones del paso y mira sus reglas y, en TypeScript, sus tipos.

import { h, type Child } from '../../../shared/dom';
import type { Phase } from '../../../shared/engine';
import type { Lang } from '../../../shared/format';
import { fill } from '../../../shared/template';
import { entryFile } from '../../document';
import type { CourseEngine, ExecuteReport, ExecuteRequest } from '../../engine';
import { renderStatus } from '../../terminal';
import type { LessonData, StepData } from '../../types';
import type {
  Check,
  CompileRequest,
  CompileResult,
  Diagnostic,
  RunRequest,
  RunResult,
} from './protocol';
import {
  diagnosticBlock,
  errorBlock,
  failureBlock,
  logLine,
  ruleMessage,
  type ReportContext,
} from './report';
import { SandboxError, type SandboxHandlers } from './sandbox';

/** Lo que el adaptador usa del compilador (client.ts); las pruebas pasan uno falso. */
export interface Compiler {
  readonly timeoutMs: number;
  readonly loaded: boolean;
  compile(request: CompileRequest, onProgress?: (phase: Phase) => void): Promise<CompileResult>;
  warm(): Promise<void>;
}

/** Lo que usa de la vista previa (sandbox.ts). */
export interface Preview {
  readonly loaded: boolean;
  load(): Promise<unknown>;
  clear(): void;
  run(request: RunRequest, handlers: SandboxHandlers): Promise<RunResult>;
}

export interface AngularDeps {
  readonly compiler: Compiler;
  /** La vista previa, dentro de `host`. */
  readonly preview: (host: HTMLElement) => Preview;
}

/** El código de un paso de un solo archivo se llama así. */
const SINGLE_FILE = 'main.ts';
export const MAX_SIZE = 20_000;

/** Las revisiones de un paso: las suyas o, en TypeScript, las salidas que espera (`runs`). */
export function checksOf(step: StepData): readonly Check[] {
  if (step.checks) return step.checks;
  return (step.runs ?? []).flatMap((run) => [
    ...(run.stdout === undefined ? [] : [{ stdout: run.stdout }]),
    ...(run.contains ?? []).map((contains) => ({ contains })),
    ...(run.throws === undefined ? [] : [{ throws: run.throws }]),
  ]);
}

/** Si los errores de tipos son los que pide el paso (ninguno, salvo que diga otros). */
export function typesPass(step: StepData, types: readonly Diagnostic[]): boolean {
  const expected = step.types?.errors ?? 'none';
  if (expected === 'none') return types.length === 0;
  const found = types.map(({ code }) => code).sort();
  return JSON.stringify(found) === JSON.stringify([...expected].sort());
}

/** Lo que se compila y se corre de un paso. */
export function requestOf(
  { step, code, files }: Pick<ExecuteRequest, 'step' | 'code' | 'files'>,
  mode: 'run' | 'submit',
): CompileRequest {
  const stepMode = step.mode === 'typescript' ? 'typescript' : 'component';
  const entry = step.files ? entryFile(step) : SINGLE_FILE;
  return {
    files: files ?? { [entry]: code },
    entry,
    mode: stepMode,
    rules: mode === 'submit' ? (step.rules ?? []) : [],
    typeCheck: stepMode === 'typescript',
  };
}

export function createAngularAdapter(
  deps: AngularDeps,
  data: LessonData,
  lang: Lang,
): CourseEngine {
  const { ui } = data;
  const context: ReportContext = { ui, errors: data.errors, lang };

  const address = h('span', { class: 'cs-address', hidden: true });
  const host = h('div', { class: 'cs-preview' });
  const previewBlock = h('div', { class: 'cs-preview-block' }, [
    h('div', { class: 'cs-preview-head' }, [h('h2', {}, [ui.preview ?? '']), address]),
    host,
  ]);
  const body = h('div', { class: 'cs-terminal-body' });
  const output = h('div', { class: 'cs-angular' }, [
    previewBlock,
    h('section', { class: 'cs-terminal', 'aria-labelledby': 'cs-console-title' }, [
      h('h2', { id: 'cs-console-title' }, [ui.terminal]),
      body,
    ]),
  ]);
  const preview = deps.preview(host);
  let component = false;

  const showAddress = (url: string) => {
    address.hidden = url === '/';
    address.textContent = url;
  };
  const idle = (text: string) => {
    host.dataset['empty'] = text;
  };

  /** La consola de una ejecución: el veredicto arriba y los mensajes según llegan. */
  function openConsole() {
    const head = h('div', { class: 'cs-verdict' });
    const logs = h('ol', { class: 'cs-logs' });
    body.replaceChildren(head, logs);
    return {
      head,
      logs,
      add: (...nodes: Child[]) => head.append(...(nodes.filter(Boolean) as Node[])),
    };
  }

  async function execute(mode: 'run' | 'submit', request: ExecuteRequest): Promise<ExecuteReport> {
    const { step, failure } = request;
    const compileRequest = requestOf(request, mode);
    const size = Object.values(compileRequest.files).reduce((sum, text) => sum + text.length, 0);
    if (size > MAX_SIZE) {
      const text = ui.problems?.['tooLong'] ?? '';
      renderStatus(body, text, undefined, 'bad');
      return { passed: false, announcement: text };
    }
    const typescript = compileRequest.mode === 'typescript';
    const loading = () => renderStatus(body, ui.loading, ui.loading_note);
    if (!deps.compiler.loaded || !preview.loaded) loading();
    else renderStatus(body, ui.running);
    showAddress('/');
    try {
      const [compiled] = await Promise.all([
        deps.compiler.compile(compileRequest, (phase) => phase === 'loading' && loading()),
        preview.load(),
      ]);
      if (compiled.diagnostics.length > 0) {
        preview.clear();
        const view = openConsole();
        view.add(
          h('p', { class: 'cs-bad' }, [ui.compile_error]),
          ...compiled.diagnostics.slice(0, 5).map((item) => diagnosticBlock(item, context)),
        );
        const [first] = compiled.diagnostics;
        return {
          passed: false,
          line: first!.line,
          file: first!.file,
          announcement: ui.compile_error,
        };
      }

      renderStatus(body, ui.running);
      const view = openConsole();
      const typeErrors = compiled.types;
      if (typeErrors.length > 0)
        view.add(
          h('p', { class: 'cs-muted' }, [ui.problems?.['typeErrors'] ?? '']),
          ...typeErrors.slice(0, 5).map((item) => diagnosticBlock(item, context)),
        );
      const result = await preview.run(
        {
          mode: compileRequest.mode,
          modules: compiled.modules,
          resources: compiled.resources,
          entry: compileRequest.entry.replace(/\.ts$/, ''),
          checks: mode === 'submit' ? checksOf(step) : [],
          ...(step.backend ? { backend: step.backend } : {}),
          ...(step.url ? { url: step.url } : {}),
        },
        {
          onLog: (entry) => view.logs.append(logLine(entry, context)),
          onUrl: showAddress,
        },
      );

      if (result.error) view.add(...errorBlock(result.error, context));
      if (mode === 'run') {
        if (!view.logs.childElementCount && !view.head.childElementCount)
          view.add(
            h('p', { class: 'cs-muted' }, [
              typescript ? ui.no_output : (ui.problems?.['quiet'] ?? ''),
            ]),
          );
        const line = typeErrors[0]?.line;
        return {
          passed: false,
          ...(line ? { line, file: typeErrors[0]!.file } : {}),
          announcement: result.error?.message ?? ui.problems?.['ran'] ?? '',
        };
      }

      const wanted = checksOf(step);
      const failed = result.checks.find((check) => !check.passed)?.failure;
      const rules = compiled.rules.filter((rule) => !rule.passed);
      const types = !typescript || typesPass(step, typeErrors);
      const passed =
        !result.error &&
        !failed &&
        result.checks.length === wanted.length &&
        rules.length === 0 &&
        types;
      view.head.prepend(
        h('p', { class: passed ? 'cs-ok' : 'cs-bad' }, [passed ? ui.verdict_ok : ui.verdict_bad]),
      );
      if (!passed) {
        if (failed) view.add(failureBlock(failed, context));
        if (!types) view.add(h('p', { class: 'cs-bad' }, [ui.problems?.['types'] ?? '']));
        view.add(...rules.map((rule) => ruleMessage(rule, ui)));
        if (failure) view.add(h('p', { class: 'cs-tip' }, [failure]));
      }
      return {
        passed,
        ...(!types && typeErrors[0] ? { line: typeErrors[0].line, file: typeErrors[0].file } : {}),
        announcement: passed ? ui.verdict_ok : ui.verdict_bad,
      };
    } catch (error) {
      if (error instanceof SandboxError && error.reason === 'timeout') {
        const text = fill(ui.timeout, { seconds: 10 });
        renderStatus(body, text, undefined, 'bad');
        return { passed: false, announcement: text };
      }
      const message = error instanceof Error ? error.message : String(error);
      const text = fill(ui.engine_error, { message });
      renderStatus(body, text, undefined, 'bad');
      return { passed: false, announcement: text, failed: true };
    }
  }

  return {
    id: 'angular',
    editorLanguage: 'typescript',
    fileLabel: ui.file,
    panels: {
      input: null,
      output,
      body,
      empty: () => renderStatus(body, ui.empty),
      open: (step) => {
        component = step.mode !== 'typescript';
        previewBlock.hidden = !component;
        preview.clear();
        showAddress('/');
        idle(ui.problems?.['previewIdle'] ?? '');
        renderStatus(body, ui.idle);
      },
    },
    warm: async () => {
      await Promise.all([deps.compiler.warm(), preview.load().catch(() => undefined)]);
    },
    run: (request) => execute('run', request),
    check: (request) => execute('submit', request),
  };
}
