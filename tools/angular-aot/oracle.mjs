// La prueba del transformador del curso contra el oficial: compila los mismos ejemplos con la
// transformación para JIT de Angular (la de compiler-cli) y con la del curso
// (labs/course/engines/angular/transform.ts), carga las clases y compara los metadatos que Angular
// lee de cada propiedad (decoradores y sus opciones), no el texto.
//
//   node tools/angular-aot/oracle.mjs   (necesita npm ci aquí y en la raíz)

import '@angular/compiler';
import * as core from '@angular/core';
import * as interop from '@angular/core/rxjs-interop';
import { constructorParametersDownlevelTransform } from '@angular/compiler-cli/private/tooling';
import * as rxjs from 'rxjs';
import ts from 'typescript';
import courseTs from 'typescript6';
import { initializerTransform } from '../../labs/course/engines/angular/transform.ts';

const LIBRARIES = { '@angular/core': core, '@angular/core/rxjs-interop': interop, rxjs };

const SAMPLES = {
  'entradas y salidas': `
    import { Component, input, model, output } from '@angular/core';
    import { outputFromObservable } from '@angular/core/rxjs-interop';
    import { Subject } from 'rxjs';
    @Component({ selector: 'app-a', template: '' })
    export class A {
      name = input('x');
      readonly id = input.required<number>();
      label = input<string>('', { alias: 'caption' });
      size = input(1, { transform: (value: number) => value * 2 });
      code = input.required({ alias: 'ref', transform: String });
      value = model(0);
      title = model.required<string>({ alias: 'heading' });
      protected page = model(1, { alias: 'current' });
      saved = output<void>();
      closed = output<string>({ alias: 'close' });
      stream = outputFromObservable(new Subject<number>());
      other = outputFromObservable(new Subject<number>(), { alias: 'more' });
      plain = 3;
      text = String('no');
    }
  `,
  consultas: `
    import { Component, Directive, ElementRef, contentChild, contentChildren, viewChild, viewChildren } from '@angular/core';
    @Directive({ selector: '[appItem]' })
    export class Item {}
    @Component({ selector: 'app-b', template: '' })
    export class B {
      first = viewChild('ref');
      required = viewChild.required<ElementRef>('box', { read: ElementRef });
      all = viewChildren(Item);
      one = contentChild(Item, { descendants: false });
      many = contentChildren<Item>(Item, { descendants: true });
      private hidden = contentChild.required(Item);
    }
  `,
  'alias de import y espacio de nombres': `
    import * as ng from '@angular/core';
    import { input as entrada, Directive } from '@angular/core';
    @Directive({ selector: '[appC]' })
    export class C {
      a = entrada(1);
      b = entrada.required<string>({ alias: 'bee' });
      c = ng.input(true);
      d = ng.model.required<number>();
      e = ng.output<void>();
      f = (ng.viewChild('x') as unknown);
    }
  `,
  'lo que no se toca': `
    import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
    function input<T>(value: T) { return value; }
    @Component({ selector: 'app-d', template: '' })
    export class D {
      @Input() old = '';
      @Output() changed = new EventEmitter<void>();
      count = signal(0);
      local = input(5);
    }
    export class E {
      value = signal(1);
    }
  `,
};

const OPTIONS = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  experimentalDecorators: true,
  useDefineForClassFields: false,
  esModuleInterop: true,
};

/** El JavaScript con la transformación oficial. */
function official(source) {
  const file = '/sample.ts';
  const host = {
    ...ts.createCompilerHost(OPTIONS),
    getSourceFile: (name, version) =>
      name === file ? ts.createSourceFile(file, source, version, true) : undefined,
    fileExists: (name) => name === file,
    readFile: (name) => (name === file ? source : undefined),
  };
  const program = ts.createProgram({
    rootNames: [file],
    options: { ...OPTIONS, noLib: true, noResolve: true, types: [] },
    host,
  });
  let output = '';
  program.emit(
    program.getSourceFile(file),
    (_, text) => {
      output = text;
    },
    undefined,
    false,
    { before: [constructorParametersDownlevelTransform(program)] },
  );
  return output;
}

/** El JavaScript con la transformación del curso. */
function course(source) {
  const problems = [];
  const { outputText } = courseTs.transpileModule(source, {
    compilerOptions: {
      target: courseTs.ScriptTarget.ES2022,
      module: courseTs.ModuleKind.CommonJS,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      esModuleInterop: true,
    },
    transformers: { before: [initializerTransform((problem) => problems.push(problem))] },
  });
  if (problems.length > 0) throw new Error(problems.map((problem) => problem.message).join('\n'));
  return outputText;
}

/** Los metadatos de cada propiedad de cada clase exportada, como los lee Angular. */
function metadata(code) {
  const module = { exports: {} };
  new Function('require', 'exports', 'module', code)(
    (name) => {
      if (!(name in LIBRARIES)) throw new Error(`import desconocido: ${name}`);
      return LIBRARIES[name];
    },
    module.exports,
    module,
  );
  const reflection = new core.ɵReflectionCapabilities();
  const plain = (value) =>
    typeof value === 'function'
      ? `función ${value.name}`
      : Array.isArray(value)
        ? value.map(plain)
        : value;
  return Object.fromEntries(
    Object.entries(module.exports)
      .filter(([, value]) => typeof value === 'function')
      .map(([name, type]) => [
        name,
        Object.fromEntries(
          Object.entries(reflection.propMetadata(type))
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([property, decorators]) => [
              property,
              decorators
                .map((decorator) =>
                  Object.fromEntries(
                    Object.entries({ ngMetadataName: decorator.ngMetadataName, ...decorator })
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([key, value]) => [key, plain(value)]),
                  ),
                )
                .sort((a, b) => a.ngMetadataName.localeCompare(b.ngMetadataName)),
            ]),
        ),
      ]),
  );
}

let failures = 0;
for (const [name, source] of Object.entries(SAMPLES)) {
  const expected = JSON.stringify(metadata(official(source)), null, 2);
  const actual = JSON.stringify(metadata(course(source)), null, 2);
  const properties = (expected.match(/"ngMetadataName"/g) ?? []).length;
  if (expected === actual) {
    console.log(`bien  ${name} (${properties} decoradores)`);
    continue;
  }
  failures++;
  console.error(`MAL   ${name}\nOficial:\n${expected}\nDel curso:\n${actual}`);
}
if (failures > 0) process.exit(1);
