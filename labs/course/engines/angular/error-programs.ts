// El programa mínimo que produce cada código explicado en _data/course/angular/errors.yml; las
// pruebas de lecciones comprueban que de verdad lo da la versión de Angular y de TypeScript del curso.

import type { AngularMode, Check } from './protocol';

export interface ErrorProgram {
  readonly mode: AngularMode;
  readonly code: string;
  readonly files?: Readonly<Record<string, string>>;
  readonly checks?: readonly Check[];
}

const typescript = (code: string): ErrorProgram => ({ mode: 'typescript', code });

export const ERROR_PROGRAMS: Readonly<Record<string, ErrorProgram>> = {
  TS2322: typescript("const id: number = '42';"),
};
