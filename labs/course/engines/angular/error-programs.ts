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

/** Un componente raíz con esa plantilla (y, si hace falta, el cuerpo de la clase). */
const component = (template: string, body = '', imports = ''): ErrorProgram => ({
  mode: 'component',
  code: `import { Component } from '@angular/core';
${imports}
@Component({ selector: 'app-root', template: \`${template}\` })
export class App {
  ${body}
}`,
});

export const ERROR_PROGRAMS: Readonly<Record<string, ErrorProgram>> = {
  NG0201: {
    mode: 'component',
    code: `import { Component, inject, Injectable } from '@angular/core';
@Injectable()
export class Missing {}
@Component({ selector: 'app-root', template: '' })
export class App {
  missing = inject(Missing);
}`,
  },
  NG0304: component('<app-missing></app-missing>'),
  NG0950: {
    mode: 'component',
    code: `import { Component, input } from '@angular/core';
@Component({ selector: 'app-child', template: '' })
export class Child {
  name = input.required<string>();
  constructor() {
    this.name();
  }
}
@Component({ selector: 'app-root', imports: [Child], template: '<app-child name="x" />' })
export class App {}`,
  },
  NG04002: {
    mode: 'component',
    code: `import { ApplicationConfig, Component, inject } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
@Component({ selector: 'app-root', template: '' })
export class App {
  constructor() {
    inject(Router).navigateByUrl('/nowhere').catch((error) => console.error(error));
  }
}
export const appConfig: ApplicationConfig = { providers: [provideRouter([])] };`,
  },
  TS2304: typescript('console.log(missing);'),
  TS2322: typescript("const id: number = '42';"),
  TS2339: typescript("const user = { name: 'Ana' };\nconsole.log(user.age);"),
  TS2341: typescript('class A { private x = 1; }\nconsole.log(new A().x);'),
  TS2345: typescript("function double(n: number) { return n * 2; }\ndouble('2');"),
  TS2353: typescript('interface A { x: number }\nconst a: A = { x: 1, y: 2 };\nconsole.log(a);'),
  TS2366: typescript("function f(n: number): string { if (n > 0) return 'a'; }\nf(1);"),
  TS2459: {
    mode: 'typescript',
    code: "import { x } from './other';\nconsole.log(x);",
    files: { 'other.ts': 'const x = 1;\nexport const y = x;' },
  },
  TS2554: typescript('function f(a: number) { return a; }\nf();'),
  TS2741: typescript(
    'interface A { x: number; y: number }\nconst a: A = { x: 1 };\nconsole.log(a);',
  ),
  TS7006: typescript('function f(a) { return a; }\nf(1);'),
};
