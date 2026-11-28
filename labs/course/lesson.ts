// La página de una lección con JavaScript: un paso a la vez, con el editor, las pistas y las piezas
// del motor a la derecha (la entrada y la terminal, en C#), y el pie con el menú, el contador y
// Atrás y Siguiente. Sin JavaScript la página se lee completa (includes/course/lesson.html); aquí se
// deja un paso visible. Esto es el núcleo, igual para todos los cursos: el código del alumno corre
// en el motor que trae el adaptador de cada curso (engine.ts y engines/).

import { textareaEditor, type CreateEditor } from '../shared/editor-api';
import { warmOnIntent } from '../shared/engine';
import { h, required } from '../shared/dom';
import type { Lang } from '../shared/format';
import { announce } from '../shared/live';
import { fill } from '../shared/template';
import {
  createStepEditor,
  entryFile,
  mainText,
  mergeSaved,
  solutionOf,
  starterOf as startOf,
  type StepEditor,
} from './document';
import type { CourseEngine } from './engine';
import type { CourseProgress } from './progress';
import { percent, reachable, startIndex, type StepStatus } from './steps';
import type { Code, LessonData, StepData } from './types';

export interface LessonDeps {
  readonly engine: CourseEngine;
  readonly progress: CourseProgress;
  readonly lang: Lang;
  readonly loadEditor?: () => Promise<CreateEditor>;
  readonly confirm?: (message: string) => boolean;
  /** Ir a otra página: la siguiente lección o el temario. */
  readonly navigate?: (url: string) => void;
}

export interface LessonController {
  /** El paso que se está viendo (desde 0). */
  index(): number;
  open(index: number): void;
  run(): Promise<void>;
  submit(): Promise<void>;
  readonly editorReady: Promise<void>;
}

export function startLesson(
  root: HTMLElement,
  data: LessonData,
  deps: LessonDeps,
): LessonController {
  const { ui, steps } = data;
  const lessonId = data.id;
  const sections = [...root.querySelectorAll<HTMLElement>('.cs-step')];
  const confirm = deps.confirm ?? ((message: string) => window.confirm(message));
  const navigate = deps.navigate ?? ((url: string) => window.location.assign(url));
  root.classList.add('cs-js');

  const progressBox = required<HTMLElement>('.cs-progress', root);
  const progressBar = required<HTMLElement>('.cs-progress-bar', root);
  const progressText = required<HTMLElement>('.cs-progress-text', root);
  const work = required<HTMLElement>('.cs-work', root);
  const bottom = required<HTMLElement>('.cs-bottom', root);
  progressBox.hidden = false;
  bottom.hidden = false;

  let index = 0;
  let running = false;
  let hintsShown = 0;
  let suppress = false;
  const step = (): StepData => steps[index]!;
  /** El código con el que empieza un paso: el de su idioma, si lo tiene, o el compartido. */
  const starterOf = (item: StepData): Code => startOf(item, data.starters[item.id]);
  const states = (): StepStatus[] => steps.map((item) => deps.progress.status(lessonId, item.id));

  // --- Panel del editor ---
  const editorHost = h('div', { class: 'cs-editor' });
  const { panels } = deps.engine;
  const hintButtons = [1, 2, 3].map((n) =>
    h('button', { class: 'cs-hint-btn', type: 'button', 'aria-label': fill(ui.hint, { n }) }, [
      '?',
    ]),
  );
  const resetButton = h('button', { class: 'cs-link cs-reset', type: 'button' }, [ui.reset]);
  const runButton = h('button', { class: 'btn btn-secondary cs-run', type: 'button' }, [ui.run]);
  const submitButton = h('button', { class: 'btn btn-primary cs-submit', type: 'button' }, [
    ui.submit,
  ]);
  const hintBox = h('div', { class: 'cs-hintbox', 'aria-live': 'polite' });
  const terminalBody = panels.body;
  // El nombre del archivo; un paso con varios archivos lo cambia por sus pestañas.
  const fileLabel = h('div', { class: 'cs-file' }, [deps.engine.fileLabel]);
  work.replaceChildren(
    fileLabel,
    editorHost,
    ...(panels.input ? [panels.input] : []),
    h('div', { class: 'cs-actions' }, [
      h('div', { class: 'cs-hints-row' }, hintButtons),
      h('div', { class: 'cs-actions-right' }, [resetButton, runButton, submitButton]),
    ]),
    hintBox,
    panels.output,
  );
  work.hidden = false;

  const editorOptions = {
    label: ui.editor_label,
    language: deps.engine.editorLanguage,
    ...(deps.engine.editorSchema ? { schema: deps.engine.editorSchema } : {}),
    ...(ui.file_tabs ? { tabsLabel: ui.file_tabs } : {}),
    ...(ui.readonly_file ? { readonlyLabel: ui.readonly_file } : {}),
    onChange: (code: Code) => {
      if (!suppress && step().kind === 'exercise')
        deps.progress.saveCode(lessonId, step().id, code);
    },
    onRun: () => void controller.run(),
    onSubmit: () => void controller.submit(),
  };
  // Mientras no llega CodeMirror (o si no carga), un <textarea> por archivo.
  let createEditor: CreateEditor = textareaEditor;
  let editor: StepEditor | undefined;
  /** El paso cuyos archivos muestra el editor: uno de un solo archivo sirve para todos los demás. */
  let editorStep: StepData | undefined;
  const mount = (item: StepData, code: Code) => {
    editor?.destroy();
    editorStep = item;
    editor = createStepEditor(editorHost, item, code, createEditor, editorOptions);
  };
  const editorReady = (deps.loadEditor?.() ?? Promise.reject(new Error('sin CodeMirror')))
    .then((create) => {
      createEditor = create;
      if (!editor || !editorStep) return;
      const code = editor.value();
      const focused = editorHost.contains(document.activeElement);
      mount(editorStep, code);
      if (focused) editor.focus();
    })
    .catch(() => undefined);
  const load = (code: Code) => {
    suppress = true;
    editor?.load(code);
    suppress = false;
  };
  /** Pone el editor para un paso: uno nuevo si cambian los archivos, o el mismo con otro código. */
  const show = (item: StepData, code: Code) => {
    if (!editor || item.files || editorStep?.files) mount(item, code);
    else load(code);
    editorStep = item;
    fileLabel.hidden = Boolean(item.files);
  };

  // --- Pie ---
  const menuList = h('ol', { class: 'cs-menu-list' });
  const counter = h('span', { class: 'cs-counter' });
  const chip = h('span', { class: 'cs-chip' });
  const backButton = h('button', { class: 'btn btn-secondary', type: 'button' }, [ui.back]);
  const nextButton = h('button', { class: 'btn btn-primary', type: 'button' }, [ui.next]);
  bottom.replaceChildren(
    h('details', { class: 'cs-menu' }, [h('summary', {}, [ui.menu]), menuList]),
    counter,
    chip,
    h('span', { class: 'cs-nav' }, [backButton, nextButton]),
  );

  function refresh(): void {
    const all = states();
    const limit = reachable(all);
    const pct = percent(all);
    progressBar.style.width = `${pct}%`;
    progressText.textContent = `${pct} %`;
    progressBox.setAttribute('aria-valuenow', String(pct));
    const current = step();
    const state = all[index] ?? 'pending';
    counter.textContent = fill(ui.step_of, {
      kind: ui.kind[current.kind] ?? '',
      n: index + 1,
      total: steps.length,
    });
    chip.textContent = ui.status[state] ?? '';
    chip.dataset['status'] = state;
    menuList.replaceChildren(
      ...steps.map((item, i) =>
        h('li', {}, [
          h(
            'button',
            {
              type: 'button',
              class: 'cs-menu-item',
              'data-i': i,
              'aria-current': i === index ? 'step' : null,
              disabled: i > limit,
            },
            [
              `${i + 1}. ${sections[i]?.dataset['title'] ?? item.id}`,
              h('span', { class: 'cs-menu-status', 'data-status': all[i] }, [
                ui.status[all[i] ?? 'pending'] ?? '',
              ]),
            ],
          ),
        ]),
      ),
    );
    const last = index === steps.length - 1;
    const reading = current.kind === 'read' && state === 'pending';
    backButton.disabled = index === 0;
    nextButton.disabled = state === 'pending' && current.kind !== 'read';
    nextButton.textContent = reading
      ? ui.understood
      : last
        ? data.next
          ? ui.next_lesson
          : ui.to_syllabus
        : ui.next;
  }

  function setBusy(on: boolean): void {
    for (const button of [runButton, submitButton, resetButton, ...hintButtons])
      button.disabled = on;
    panels.output.toggleAttribute('aria-busy', on);
    if (!on) updateHints();
  }

  // --- Pistas y solución ---
  const hintItems = (): HTMLElement[] => [
    ...sections[index]!.querySelectorAll<HTMLElement>('.cs-hint-list > li'),
  ];

  function updateHints(): void {
    const total = hintItems().length;
    hintButtons.forEach((button, i) => {
      button.disabled = i >= total;
      button.setAttribute('aria-pressed', String(i < hintsShown));
    });
  }

  function showHint(n: number): void {
    const items = hintItems();
    hintsShown = Math.max(hintsShown, n + 1);
    const shown = items
      .slice(0, hintsShown)
      .map((item, i) =>
        h('p', { class: 'cs-hint' }, [
          h('strong', {}, [`${fill(ui.hint, { n: i + 1 })}: `]),
          ...[...item.cloneNode(true).childNodes],
        ]),
      );
    const more =
      hintsShown >= items.length
        ? h('button', { class: 'cs-link', type: 'button' }, [ui.show_solution])
        : null;
    more?.addEventListener('click', showSolution);
    hintBox.replaceChildren(...h('div', {}, [...shown, more]).childNodes);
    updateHints();
    announce(shown.at(-1)?.textContent ?? '');
  }

  function showSolution(): void {
    const current = step();
    const clone = sections[index]!.querySelector('.cs-solution')?.cloneNode(true) as
      HTMLElement | undefined;
    // Del bloque de la página queda la explicación: el título y el código de la solución (los
    // primeros bloques resaltados, uno por archivo) ya salen en la terminal.
    clone?.querySelector('summary')?.remove();
    const blocks = current.files?.filter((file) => !file.readonly).length ?? 1;
    clone?.querySelectorAll(':scope > .cs-file-name').forEach((name) => name.remove());
    [...(clone?.querySelectorAll(':scope > div.highlighter-rouge') ?? [])]
      .slice(0, blocks)
      .forEach((block) => block.remove());
    const solution = solutionOf(current);
    const loadButton = h('button', { class: 'btn btn-secondary', type: 'button' }, [
      ui.load_solution,
    ]);
    loadButton.addEventListener('click', () => {
      load(solution);
      deps.progress.saveCode(lessonId, current.id, solution);
      editor?.focus();
    });
    // En un paso con varios archivos, los que se editan, cada uno con su nombre.
    const code =
      typeof solution === 'string'
        ? [h('pre', { class: 'cs-out' }, [solution])]
        : (current.files ?? [])
            .filter((file) => !file.readonly)
            .flatMap((file) => [
              h('p', { class: 'cs-file-name' }, [file.name]),
              h('pre', { class: 'cs-out' }, [solution[file.name] ?? '']),
            ]);
    terminalBody.replaceChildren(
      ...h('div', {}, [
        h('h3', { class: 'cs-run-title' }, [ui.solution_title]),
        ...code,
        ...(clone ? [...clone.childNodes] : []),
        loadButton,
      ]).childNodes,
    );
    if (deps.progress.status(lessonId, current.id) === 'pending') {
      deps.progress.mark(lessonId, current.id, 'seen');
      refresh();
    }
  }

  // --- Preguntas de opción y pasos capturados ---
  // Un paso capturado es una pregunta con un botón más: su predicción (si la trae) se contesta como
  // una pregunta de opción, y Ver salida muestra lo que grabó un servidor real sin contestarla.
  function setupChoice(section: HTMLElement, current: StepData): void {
    section.querySelector('.cs-form')?.remove();
    const captured = current.kind === 'captured';
    const correct = captured ? current.predict?.answer : current.answer;
    const options = [...section.querySelectorAll<HTMLElement>('.cs-options > li')];
    const name = `cs-choice-${current.id}`;
    const feedback = h('p', { class: 'cs-feedback', role: 'status' });
    // Sin JavaScript la respuesta (o la salida) está cerrada en un <details>; aquí se abre al acertar.
    const answer = section.querySelector<HTMLDetailsElement>('details.cs-solution');
    const reveal = () => {
      section.classList.add('cs-answered');
      if (answer) answer.open = true;
    };
    const show = captured
      ? h('button', { class: 'btn btn-secondary cs-show-output', type: 'button' }, [
          ui.show_output ?? '',
        ])
      : null;
    const form = h('form', { class: 'cs-form' }, [
      options.length > 0
        ? h('fieldset', {}, [
            h('legend', {}, [ui.choose]),
            // El texto de la opción puede traer `código`: se copian sus nodos, dentro de un solo <span>.
            ...options.map((item, i) =>
              h('label', { class: 'cs-option' }, [
                h('input', { type: 'radio', name, value: i }),
                h('span', {}, [...item.cloneNode(true).childNodes]),
              ]),
            ),
          ])
        : null,
      options.length > 0
        ? h('button', { class: 'btn btn-primary', type: 'submit' }, [ui.submit])
        : null,
      show,
      feedback,
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const chosen = form.querySelector<HTMLInputElement>('input:checked');
      if (!chosen) {
        feedback.textContent = ui.choose;
      } else if (Number(chosen.value) === correct) {
        deps.progress.mark(lessonId, current.id, 'done');
        feedback.textContent = ui.verdict_ok;
        reveal();
        announce(ui.verdict_ok);
        refresh();
      } else {
        feedback.textContent = ui.wrong;
        announce(ui.wrong);
      }
    });
    show?.addEventListener('click', () => {
      // Ver la salida sin acertar cuenta como "visto", igual que ver una solución; en un paso sin
      // predicción, verla es resolverlo.
      if (deps.progress.status(lessonId, current.id) === 'pending')
        deps.progress.mark(lessonId, current.id, options.length > 0 ? 'seen' : 'done');
      reveal();
      announce(ui.show_output ?? '');
      refresh();
    });
    if (options.length > 0) section.querySelector('.cs-options')?.after(form);
    else (answer ?? section).before(form);
    const status = deps.progress.status(lessonId, current.id);
    const solved = status === 'done' || (captured && status === 'seen');
    section.classList.toggle('cs-answered', solved);
    if (answer) answer.open = solved;
  }

  // --- Ejecutar y enviar ---
  async function execute(mode: 'run' | 'submit'): Promise<void> {
    const current = step();
    if (current.kind !== 'exercise' || running || !editor) return;
    const code = editor.value();
    const main = mainText(current, code);
    if (main.trim() === '') {
      panels.empty();
      announce(ui.empty);
      return;
    }
    running = true;
    setBusy(true);
    editor.markLine(null);
    try {
      const failure = sections[index]!.querySelector('.cs-failure')?.textContent?.trim();
      const request = {
        step: current,
        code: main,
        ...(typeof code === 'string' ? {} : { files: code }),
        ...(failure ? { failure } : {}),
      };
      const report = await (mode === 'submit'
        ? deps.engine.check(request)
        : deps.engine.run(request));
      if (report.line)
        editor.markLine(
          report.line,
          report.file ?? (current.files ? entryFile(current) : undefined),
        );
      if (report.passed) deps.progress.mark(lessonId, current.id, 'done', code);
      announce(report.announcement);
      if (!report.failed) refresh();
    } finally {
      running = false;
      setBusy(false);
    }
  }

  // --- Abrir un paso ---
  function open(target: number): void {
    if (target < 0 || target >= steps.length || target > reachable(states())) return;
    index = target;
    hintsShown = 0;
    const current = step();
    sections.forEach((section, i) => {
      section.hidden = i !== index;
    });
    root.dataset['kind'] = current.kind;
    deps.progress.setLast(lessonId, current.id);
    const exercise = current.kind === 'exercise';
    work.hidden = !exercise;
    hintBox.replaceChildren();
    if (exercise) {
      show(
        current,
        mergeSaved(current, deps.progress.code(lessonId, current.id), data.starters[current.id]),
      );
      panels.open(current);
      updateHints();
    }
    if (current.kind === 'choice' || current.kind === 'captured')
      setupChoice(sections[index]!, current);
    refresh();
  }

  // --- Eventos ---
  hintButtons.forEach((button, i) => button.addEventListener('click', () => showHint(i)));
  runButton.addEventListener('click', () => void controller.run());
  submitButton.addEventListener('click', () => void controller.submit());
  resetButton.addEventListener('click', () => {
    if (!confirm(ui.reset_confirm)) return;
    load(starterOf(step()));
    deps.progress.saveCode(lessonId, step().id, starterOf(step()));
    editor?.markLine(null);
    editor?.focus();
  });
  backButton.addEventListener('click', () => open(index - 1));
  nextButton.addEventListener('click', () => {
    const current = step();
    if (current.kind === 'read' && deps.progress.status(lessonId, current.id) === 'pending') {
      deps.progress.mark(lessonId, current.id, 'done');
    }
    if (index < steps.length - 1) open(index + 1);
    else {
      announce(ui.lesson_done);
      navigate(data.next?.url ?? data.syllabus);
    }
  });
  menuList.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
    if (button) open(Number(button.dataset['i']));
  });
  warmOnIntent(root, deps.engine);

  const controller: LessonController = {
    index: () => index,
    open,
    run: () => execute('run'),
    submit: () => execute('submit'),
    editorReady,
  };

  const last = deps.progress.last();
  const lastIndex =
    last?.lesson === lessonId ? steps.findIndex((item) => item.id === last.step) : undefined;
  open(startIndex(states(), lastIndex));
  return controller;
}
