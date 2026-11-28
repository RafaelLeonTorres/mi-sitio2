// El código de un paso en el editor: un archivo (C#, SQL, un ejercicio de TypeScript) o varios, con
// una pestaña por archivo (los componentes de Angular). El núcleo de la lección guarda y manda al motor
// lo que esto devuelve, sin saber cuántos archivos son.

import type { CodeEditor, CreateEditor, EditorOptions } from '../shared/editor-api';
import { h } from '../shared/dom';
import { initTabs } from '../shared/tabs';
import { fill } from '../shared/template';
import type { Code, Files, StepData, StepFile } from './types';

/** El código con el que empieza un paso; `own` es el de su idioma, si lo tiene. */
export function starterOf(step: StepData, own?: string): Code {
  if (step.files) return mapFiles(step.files, (file) => file.starter ?? '');
  return own ?? step.starter ?? '';
}

/** La solución de un paso: la de cada archivo, o la del único. */
export function solutionOf(step: StepData): Code {
  if (step.files) return mapFiles(step.files, (file) => file.solution ?? file.starter ?? '');
  return step.solution ?? '';
}

/** El archivo principal de un paso con varios: `entry` o el primero. */
export function entryFile(step: StepData): string {
  return step.entry ?? step.files?.[0]?.name ?? 'main.ts';
}

/**
 * El código guardado de un paso, puesto sobre sus archivos de ahora: lo guardado manda en los que se
 * editan; los de solo lectura y los que la lección ya no tiene se ignoran.
 */
export function mergeSaved(step: StepData, saved: Code | undefined, own?: string): Code {
  const start = starterOf(step, own);
  if (saved === undefined) return start;
  if (!step.files) return typeof saved === 'string' ? saved : start;
  if (typeof saved === 'string') return start;
  return mapFiles(step.files, (file) =>
    !file.readonly && typeof saved[file.name] === 'string'
      ? saved[file.name]!
      : (file.starter ?? ''),
  );
}

/** El texto del archivo principal: lo que mira el núcleo para saber si hay algo que correr. */
export function mainText(step: StepData, code: Code): string {
  return typeof code === 'string' ? code : (code[entryFile(step)] ?? '');
}

/** El lenguaje del editor según la extensión del archivo. */
export function languageOf(name: string): NonNullable<EditorOptions['language']> {
  if (name.endsWith('.html')) return 'html';
  if (name.endsWith('.css')) return 'css';
  if (name.endsWith('.json')) return 'json';
  return 'typescript';
}

export interface StepEditor {
  value(): Code;
  load(code: Code): void;
  focus(): void;
  /** Marca el renglón de un error (desde 1), en su archivo; null quita las marcas. */
  markLine(line: number | null, file?: string): void;
  destroy(): void;
}

export interface StepEditorOptions extends Omit<EditorOptions, 'doc' | 'onChange'> {
  readonly onChange: (code: Code) => void;
  /** Los nombres de las pestañas y de un archivo que no se edita (ui-angular.yml). */
  readonly tabsLabel?: string;
  readonly readonlyLabel?: string;
}

let sequence = 0;

/**
 * El editor de un paso dentro de `host`, que queda vacío antes. Con varios archivos, una pestaña por
 * archivo, cada uno con su propio editor (así cada uno conserva su historial de deshacer).
 */
export function createStepEditor(
  host: HTMLElement,
  step: StepData,
  code: Code,
  create: CreateEditor,
  options: StepEditorOptions,
): StepEditor {
  const { onChange, tabsLabel, readonlyLabel, ...base } = options;
  host.replaceChildren();
  if (!step.files) {
    const editor = create(host, {
      ...base,
      doc: typeof code === 'string' ? code : '',
      onChange: (value) => onChange(value),
    });
    return {
      value: () => editor.getValue(),
      load: (next) => editor.setValue(typeof next === 'string' ? next : ''),
      focus: () => editor.focus(),
      markLine: (line) => editor.markLine(line),
      destroy: () => editor.destroy(),
    };
  }

  const files = step.files;
  const initial = typeof code === 'string' ? {} : code;
  const prefix = `cs-file-${++sequence}`;
  const tablist = h('div', {
    class: 'cs-tabs',
    role: 'tablist',
    'aria-label': tabsLabel ?? base.label,
  });
  const entry = entryFile(step);
  const editors = new Map<string, CodeEditor>();
  const tabs = new Map<string, HTMLButtonElement>();
  const panels = files.map((file, index) => {
    const tab = h(
      'button',
      {
        type: 'button',
        role: 'tab',
        class: 'cs-tab',
        id: `${prefix}-tab-${index}`,
        'aria-controls': `${prefix}-panel-${index}`,
        'aria-selected': String(file.name === entry),
        'data-file': file.name,
        'data-readonly': file.readonly ? 'true' : null,
      },
      [
        file.name,
        file.readonly && readonlyLabel
          ? h('span', { class: 'cs-tab-lock' }, [` (${readonlyLabel})`])
          : null,
      ],
    );
    tabs.set(file.name, tab);
    tablist.append(tab);
    return h('div', {
      role: 'tabpanel',
      class: 'cs-tabpanel',
      id: `${prefix}-panel-${index}`,
      'aria-labelledby': `${prefix}-tab-${index}`,
    });
  });
  host.append(tablist, ...panels);

  const value = (): Files =>
    Object.fromEntries(files.map((file) => [file.name, editors.get(file.name)!.getValue()]));

  files.forEach((file, index) => {
    editors.set(
      file.name,
      create(panels[index]!, {
        ...base,
        label: fill('{label}: {file}', { label: base.label, file: file.name }),
        language: languageOf(file.name),
        ...(file.readonly ? { readOnly: true } : {}),
        doc: initial[file.name] ?? file.starter ?? '',
        onChange: () => onChange(value()),
      }),
    );
  });

  let current = entry;
  const select = initTabs(tablist, (tab) => {
    current = tab.dataset['file'] ?? current;
  });
  const show = (name: string) => {
    const tab = tabs.get(name);
    if (tab) select(tab);
  };

  return {
    value,
    load: (next) => {
      if (typeof next === 'string') return;
      for (const file of files) editors.get(file.name)!.setValue(next[file.name] ?? '');
    },
    focus: () => editors.get(current)?.focus(),
    markLine: (line, file) => {
      for (const editor of editors.values()) editor.markLine(null);
      if (line === null) return;
      const name = file ?? entry;
      show(name);
      editors.get(name)?.markLine(line);
    },
    destroy: () => {
      for (const editor of editors.values()) editor.destroy();
      host.replaceChildren();
    },
  };
}

function mapFiles(files: readonly StepFile[], of: (file: StepFile) => string): Files {
  return Object.fromEntries(files.map((file) => [file.name, of(file)]));
}
