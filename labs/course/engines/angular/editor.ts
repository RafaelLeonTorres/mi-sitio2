// El editor del curso de Angular: el mismo CodeMirror de los demás cursos con TypeScript, HTML y CSS.
// Va aparte para que esos lenguajes solo se descarguen en las lecciones de Angular.

import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { indentUnit } from '@codemirror/language';
import { createEditorWith } from '../../../shared/editor';

export const createAngularEditor = createEditorWith(({ language }) => [
  indentUnit.of('  '),
  language === 'html'
    ? html({ matchClosingTags: true, autoCloseTags: true })
    : language === 'css'
      ? css()
      : javascript({ typescript: true }),
]);
