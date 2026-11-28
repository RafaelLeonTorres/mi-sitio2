// Los avisos de la consola de un ejercicio de Angular: lo que escribió la aplicación (los errores con
// la explicación de su código), los errores de compilación y qué revisión no pasó. Solo arma el DOM.

import { h, type Child } from '../../../shared/dom';
import type { Lang } from '../../../shared/format';
import { fill, inlineCode } from '../../../shared/template';
import type { CourseUi, ErrorNotes } from '../../types';
import type { Diagnostic, Failure, LogEntry, RuleResult, RunError } from './protocol';

export interface ReportContext {
  readonly ui: CourseUi;
  readonly errors: ErrorNotes;
  readonly lang: Lang;
}

/** Los códigos de error de Angular que aparecen en un mensaje (`NG0303`, `NG01101`...). */
export function errorCodes(text: string): string[] {
  return [...new Set(text.match(/\bNG0?\d{3,4}\b/g) ?? [])];
}

function notes(codes: readonly string[], ctx: ReportContext): HTMLElement[] {
  return codes.flatMap((code) => {
    const note = ctx.errors[code]?.[ctx.lang];
    return note
      ? [h('p', { class: 'cs-error-note' }, [h('strong', {}, [`${code}: `]), ...inlineCode(note)])]
      : [];
  });
}

export function logLine(entry: LogEntry, ctx: ReportContext): HTMLElement {
  const bad = entry.level === 'error' || entry.level === 'warn';
  return h('li', { class: `cs-log cs-log-${entry.level}` }, [
    h('pre', { class: 'cs-out' }, [entry.text]),
    ...(bad ? notes(errorCodes(entry.text), ctx) : []),
  ]);
}

export function diagnosticBlock(diagnostic: Diagnostic, ctx: ReportContext): HTMLElement {
  const { ui } = ctx;
  return h('div', { class: 'cs-diag' }, [
    h('p', { class: 'cs-bad' }, [
      `${diagnostic.file}, ${ui.line.toLowerCase()} ${diagnostic.line}: ${diagnostic.code}`,
    ]),
    h('p', { class: 'cs-muted' }, [`${ui.original_message}: ${diagnostic.message}`]),
    ...notes([diagnostic.code], ctx),
  ]);
}

/** El aviso de por qué la aplicación o el programa no corrió hasta el final. */
export function errorBlock(error: RunError, ctx: ReportContext): HTMLElement[] {
  const { ui } = ctx;
  const own = ui.problems?.[error.name];
  const text = own
    ? fill(own, { name: error.message, message: error.message })
    : fill(ui.runtime_error, { type: error.name, message: error.message });
  return [
    h('p', { class: 'cs-bad' }, own ? inlineCode(text) : [text]),
    ...notes(errorCodes(error.message), ctx),
  ];
}

/** Qué esperaba una revisión y qué vio. */
export function failureBlock(failure: Failure, ctx: ReportContext): HTMLElement {
  const { ui } = ctx;
  const template = ui.failed[failure.kind] ?? ui.failed['other'] ?? failure.kind;
  const text = fill(template, {
    selector: failure.selector ?? '',
    expected: failure.expected ?? '',
    actual: failure.actual ?? '',
    name: failure.name ?? '',
  });
  const long = failure.kind === 'stdout' || failure.kind === 'consoleLogs';
  const nodes: Child[] = [h('p', { class: 'cs-bad' }, inlineCode(text))];
  if (long)
    nodes.push(
      h('p', { class: 'cs-muted' }, [`${ui.expected}:`]),
      h('pre', { class: 'cs-out' }, [failure.expected ?? '']),
      h('p', { class: 'cs-muted' }, [`${ui.got}:`]),
      h('pre', { class: 'cs-out' }, [failure.actual || ui.no_output]),
    );
  return h('div', { class: 'cs-failed' }, nodes);
}

/** El mensaje de una regla que no se cumplió, o null si no hay texto para ella. */
export function ruleMessage(rule: RuleResult, ui: CourseUi): HTMLElement | null {
  const many = rule.min !== undefined && rule.min > 1 ? ui.rules_min[rule.kind] : undefined;
  const template = many ?? ui.rules[rule.kind];
  if (!template) return null;
  const name = rule.name ?? '';
  const text = fill(template, {
    name: rule.kind.endsWith('-syntax') ? (ui.syntax[name] ?? name) : name,
    min: rule.min ?? 1,
  });
  return h('p', { class: 'cs-bad' }, inlineCode(text));
}
