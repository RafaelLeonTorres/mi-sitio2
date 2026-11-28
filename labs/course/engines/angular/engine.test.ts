// @vitest-environment jsdom
// El motor del curso de Angular de punta a punta: compilar los archivos (con los transformadores),
// arrancar Angular de verdad sobre jsdom y revisar lo que se ve.

import { describe, expect, it } from 'vitest';
import { typescriptLibs } from '../../../../scripts/angular-lib.mjs';
import { compileStep } from './compile';
import type { AngularRule, Backend, Check, CompileRequest, RunResult } from './protocol';
import { focusOn, leave } from './runtime/dom';
import { run } from './runtime/harness';
import { LIBRARIES } from './runtime/libraries';

const libs = typescriptLibs();

interface Options {
  readonly checks?: readonly Check[];
  readonly backend?: Backend;
  readonly url?: string;
  readonly rules?: readonly AngularRule[];
}

async function component(files: Record<string, string>, options: Options = {}) {
  const compiled = compileStep({
    files,
    entry: 'app.ts',
    mode: 'component',
    rules: options.rules ?? [],
    typeCheck: false,
  });
  expect(compiled.diagnostics).toEqual([]);
  const handle = await run(
    {
      mode: 'component',
      modules: compiled.modules,
      resources: compiled.resources,
      entry: 'app',
      checks: options.checks ?? [],
      ...(options.backend ? { backend: options.backend } : {}),
      ...(options.url ? { url: options.url } : {}),
    },
    LIBRARIES,
  );
  const html = document.body.innerHTML;
  const logs = handle.console.entries;
  handle.destroy();
  return { result: handle.result, logs, html, rules: compiled.rules };
}

/** Lo que falló: el error de arranque o la revisión que no pasó. */
const failures = (result: RunResult) => [
  ...(result.error ? [result.error] : []),
  ...result.checks.filter((check) => !check.passed).map((check) => check.failure),
];

async function program(source: string, checks: readonly Check[] = [], typeCheck = false) {
  const request: CompileRequest = {
    files: { 'main.ts': source },
    entry: 'main.ts',
    mode: 'typescript',
    rules: [],
    typeCheck,
  };
  const compiled = compileStep(request, libs);
  const handle = await run(
    {
      mode: 'typescript',
      modules: compiled.modules,
      resources: compiled.resources,
      entry: 'main',
      checks,
    },
    LIBRARIES,
  );
  handle.destroy();
  return { compiled, result: handle.result, stdout: handle.console.stdout() };
}

describe('componentes', () => {
  it('arranca, enseña señales y responde a clics', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component, computed, signal } from '@angular/core';

          @Component({
            selector: 'app-root',
            template: '<p id="count">{{ count() }} ({{ double() }})</p><button id="inc" (click)="inc()">+1</button>',
          })
          export class App {
            count = signal(0);
            double = computed(() => this.count() * 2);
            inc() {
              this.count.update((n) => n + 1);
            }
          }
        `,
      },
      {
        checks: [
          { render: { selector: '#count', text: '0 (0)' } },
          { interact: [{ click: '#inc' }, { click: '#inc' }] },
          { render: { selector: '#count', text: '2 (4)' } },
          { console: { errors: 'none' } },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
    expect(result.checks).toHaveLength(4);
  });

  it('input(), output(), model() y viewChild() funcionan en JIT gracias al transformador', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component, ElementRef, afterNextRender, input, model, output, signal, viewChild } from '@angular/core';
          import { outputFromObservable } from '@angular/core/rxjs-interop';
          import { Subject } from 'rxjs';

          @Component({
            selector: 'app-child',
            template: '<p class="name">{{ label() }}: {{ name() }}</p><button (click)="picked.emit(name())">Pick</button><button class="more" (click)="size.set(size() + 1)">{{ size() }}</button>',
          })
          export class Child {
            readonly name = input.required<string>();
            readonly label = input('Name', { alias: 'caption', transform: (v: string) => v.toUpperCase() });
            readonly picked = output<string>();
            readonly closed = outputFromObservable(new Subject<void>(), { alias: 'bye' });
            size = model(1);
          }

          @Component({
            selector: 'app-root',
            imports: [Child],
            template: '<app-child #child name="Ana" caption="who" (picked)="last.set($event)" [(size)]="size" /><p id="last">{{ last() }} {{ size() }}</p><input #box value="x" /><p id="focus">{{ found() }}</p>',
          })
          export class App {
            last = signal('');
            size = signal(5);
            box = viewChild.required<ElementRef<HTMLInputElement>>('box');
            found = signal('');
            constructor() {
              afterNextRender(() => this.found.set(this.box().nativeElement.value));
            }
          }
        `,
      },
      {
        checks: [
          { render: { selector: '.name', text: 'WHO: Ana' } },
          { render: { selector: '#focus', text: 'x' } },
          { interact: [{ click: 'app-child button' }, { click: '.more' }] },
          { render: { selector: '#last', text: 'Ana 6' } },
          { console: { errors: 'none' } },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
  });

  it('una revisión que no se cumple dice qué esperaba y qué vio', async () => {
    const source = {
      'app.ts': `
        import { Component } from '@angular/core';
        @Component({ selector: 'app-root', template: '<p id="a" class="x">Hola</p><input value="1" />' })
        export class App {}
      `,
    };
    const expectFailure = async (check: Check) => {
      const { result } = await component(source, { checks: [{ ...check, within: 40 }] });
      return result.checks[0]?.failure;
    };
    expect(await expectFailure({ render: { selector: '#a', text: 'Adiós' } })).toEqual({
      kind: 'text',
      selector: '#a',
      expected: 'Adiós',
      actual: 'Hola',
    });
    expect((await expectFailure({ render: { selector: '#b', text: 'x' } }))?.kind).toBe('missing');
    expect((await expectFailure({ render: { selector: 'p', count: 2 } }))?.actual).toBe('1');
    expect((await expectFailure({ render: { selector: '#a', class: 'y' } }))?.kind).toBe('class');
    expect((await expectFailure({ render: { selector: '#a', noClass: 'x' } }))?.kind).toBe(
      'noClass',
    );
    expect((await expectFailure({ render: { selector: 'input', value: '2' } }))?.kind).toBe(
      'value',
    );
    expect((await expectFailure({ render: { selector: '#a', visible: false } }))?.kind).toBe(
      'hidden',
    );
    expect((await expectFailure({ interact: [{ click: '#nada' }] }))?.kind).toBe('missing');
    expect((await expectFailure({ console: { logs: ['x'] } }))?.kind).toBe('consoleLogs');
    expect((await expectFailure({ url: '/otra' }))?.kind).toBe('url');
    expect((await expectFailure({ requests: { url: '/api/x' } }))?.kind).toBe('request');
  });

  it('lee plantillas y estilos de sus archivos', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component } from '@angular/core';
          @Component({ selector: 'app-root', templateUrl: './app.html', styleUrl: './app.css' })
          export class App {
            items = ['a', 'b'];
          }
        `,
        'app.html': '<ul>@for (item of items; track item) { <li>{{ item }}</li> }</ul>',
        'app.css': 'li { color: rgb(10, 20, 30); }',
      },
      {
        checks: [
          { render: { selector: 'li', texts: ['a', 'b'] } },
          { render: { selector: 'li', style: { color: 'rgb(10, 20, 30)' } } },
        ],
      },
    );
    expect(failures(result)).toEqual([]);
  });

  it('formularios reactivos y de plantilla', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component, signal } from '@angular/core';
          import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

          @Component({
            selector: 'app-root',
            imports: [FormsModule, ReactiveFormsModule],
            template: \`
              <input id="name" [(ngModel)]="name" />
              <p id="hello">Hola, {{ name }}</p>
              <select id="color" [(ngModel)]="color"><option value="red">Rojo</option><option value="blue">Azul</option></select>
              <p id="color-out">{{ color }}</p>
              <form [formGroup]="form" (ngSubmit)="save()">
                <input id="email" formControlName="email" />
                <button type="submit" [disabled]="form.invalid">Guardar</button>
              </form>
              <p id="saved">{{ saved() }}</p>
            \`,
          })
          export class App {
            name = '';
            color = 'red';
            form = new FormGroup({ email: new FormControl('', [Validators.required, Validators.email]) });
            saved = signal('');
            save() {
              this.saved.set(this.form.value.email ?? '');
            }
          }
        `,
      },
      {
        checks: [
          { render: { selector: 'button', disabled: true } },
          {
            interact: [
              { type: '#name', text: 'Ana' },
              { select: '#color', value: 'Azul' },
            ],
          },
          { render: { selector: '#hello', text: 'Hola, Ana' } },
          { render: { selector: '#color-out', text: 'blue' } },
          {
            interact: [
              { type: '#email', text: 'ana@example.com' },
              { press: '#email', key: 'Enter' },
            ],
          },
          { render: { selector: '#saved', text: 'ana@example.com' } },
          { console: { errors: 'none' } },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
  });

  it('HttpClient habla con el servidor simulado', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component, inject, signal } from '@angular/core';
          import { HttpClient, provideHttpClient, withInterceptors, HttpInterceptorFn } from '@angular/common/http';

          interface User { id: number; name: string }

          const token: HttpInterceptorFn = (req, next) => next(req.clone({ setHeaders: { 'X-Token': 'abc' } }));

          @Component({
            selector: 'app-root',
            template: \`
              @for (user of users(); track user.id) { <li>{{ user.name }}</li> }
              <button (click)="add()">Add</button>
              <p id="error">{{ error() }}</p>
            \`,
          })
          export class App {
            private http = inject(HttpClient);
            users = signal<User[]>([]);
            error = signal('');
            constructor() {
              this.load();
              this.http.get('/api/missing').subscribe({ error: (e) => this.error.set(String(e.status)) });
            }
            load() {
              this.http.get<User[]>('/api/users', { params: { q: 'a' } }).subscribe((users) => this.users.set(users));
            }
            add() {
              this.http.post('/api/users', { name: 'Alba' }).subscribe(() => this.load());
            }
          }

          export const appConfig = { providers: [provideHttpClient(withInterceptors([token]))] };
        `,
      },
      {
        backend: {
          data: {
            users: [
              { id: 1, name: 'Ana' },
              { id: 2, name: 'Luis' },
            ],
          },
          routes: [{ path: '/api/users', collection: 'users' }],
        },
        checks: [
          { render: { selector: 'li', texts: ['Ana'] } },
          { render: { selector: '#error', text: '404' } },
          { interact: [{ click: 'button' }] },
          { render: { selector: 'li', texts: ['Ana', 'Alba'] } },
          {
            requests: {
              method: 'POST',
              url: '/api/users',
              body: { name: 'Alba' },
              headers: { 'X-Token': 'abc' },
            },
          },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
  });

  it('el enrutador navega en memoria', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component, input } from '@angular/core';
          import { RouterLink, RouterOutlet, provideRouter, withComponentInputBinding } from '@angular/router';

          @Component({ selector: 'app-home', template: '<h2>Home</h2>' })
          export class Home {}

          @Component({ selector: 'app-user', template: '<h2>User {{ id() }}</h2>' })
          export class User {
            id = input('');
          }

          @Component({
            selector: 'app-root',
            imports: [RouterLink, RouterOutlet],
            template: '<nav><a routerLink="/users/7">Seven</a></nav><router-outlet />',
          })
          export class App {}

          export const appConfig = {
            providers: [
              provideRouter(
                [
                  { path: '', component: Home },
                  { path: 'users/:id', component: User },
                  { path: 'lazy', loadComponent: () => import('./lazy').then((m) => m.Lazy) },
                ],
                withComponentInputBinding(),
              ),
            ],
          };
        `,
        'lazy.ts': `
          import { Component } from '@angular/core';
          @Component({ selector: 'app-lazy', template: '<h2>Lazy</h2>' })
          export class Lazy {}
        `,
      },
      {
        checks: [
          { render: { selector: 'h2', text: 'Home' } },
          { url: '/' },
          { interact: [{ click: 'a' }] },
          { render: { selector: 'h2', text: 'User 7' } },
          { url: '/users/7' },
          { interact: [{ navigate: '/lazy' }] },
          { render: { selector: 'h2', text: 'Lazy' } },
          { interact: [{ back: true }] },
          { render: { selector: 'h2', text: 'User 7' } },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
  });

  it('@defer con temporizador e interacción', async () => {
    const { result } = await component(
      {
        'app.ts': `
          import { Component } from '@angular/core';
          @Component({
            selector: 'app-root',
            template: \`
              @defer (on timer(50ms)) { <p id="late">late</p> } @placeholder { <p id="wait">wait</p> }
              @defer (on interaction) { <p id="clicked">clicked</p> } @placeholder { <button>Load</button> }
            \`,
          })
          export class App {}
        `,
      },
      {
        checks: [
          { render: { selector: '#wait', text: 'wait' } },
          { render: { selector: '#late', text: 'late' } },
          { interact: [{ click: 'button' }] },
          { render: { selector: '#clicked', text: 'clicked' } },
        ],
      },
    );
    expect(result.error).toBeUndefined();
    expect(failures(result)).toEqual([]);
  });

  it('los errores de Angular llegan a la consola con su código', async () => {
    const { result, logs } = await component(
      {
        'app.ts': `
          import { Component } from '@angular/core';
          @Component({ selector: 'app-root', template: '<app-missing></app-missing><div [foo]="1"></div>' })
          export class App {}
        `,
      },
      { checks: [{ console: { error: 'NG0304' } }, { console: { error: 'NG0303' } }] },
    );
    expect(logs.map((entry) => entry.text).join('\n')).toMatch(/NG0304/);
    expect(failures(result)).toEqual([]);
  });

  it('una plantilla rota no arranca y dice por qué', async () => {
    const { result } = await component({
      'app.ts': `
        import { Component } from '@angular/core';
        @Component({ selector: 'app-root', template: '<p>{{ a( }}</p>' })
        export class App {}
      `,
    });
    expect(result.error?.message).toMatch(/Parser Error|Errors during JIT/);
  });

  it('un ciclo infinito se detiene', async () => {
    const { result } = await component({
      'app.ts': `
        import { Component } from '@angular/core';
        @Component({ selector: 'app-root', template: '' })
        export class App {
          constructor() {
            outer: while (true) { continue outer; }
          }
        }
      `,
    });
    expect(result.error?.name).toBe('CourseLoopError');
  });

  it('un import que no existe tiene su propio error', async () => {
    const { result } = await component({
      'app.ts': `
        import { thing } from 'lodash';
        thing();
        export class App {}
      `,
    });
    expect(result.error).toEqual({ name: 'CoursePackageError', message: 'lodash' });
  });

  it('las reglas miran el árbol y las plantillas', async () => {
    const { rules } = await component(
      {
        'app.ts': `
          import { Component, signal } from '@angular/core';
          @Component({ selector: 'app-root', template: '@if (on()) { <p>on</p> }' })
          export class App {
            on = signal(true);
          }
        `,
      },
      {
        rules: [
          { kind: 'uses-call', name: 'signal' },
          { kind: 'template-uses', name: '@if' },
          { kind: 'template-avoids', name: '*ngIf' },
          { kind: 'avoids-decorator', name: 'Input' },
          { kind: 'uses-syntax', name: 'ConstKeyword' },
          { kind: 'avoids-import', name: 'CommonModule' },
          { kind: 'avoids-import', name: 'signal' },
        ],
      },
    );
    expect(rules.map((rule) => rule.passed)).toEqual([true, true, true, true, false, true, false]);
  });
});

describe('TypeScript', () => {
  it('compila, corre y compara la salida', async () => {
    const { result, stdout } = await program(
      `
        interface User { name: string; age?: number }
        const users: User[] = [{ name: 'Ana', age: 30 }, { name: 'Luis' }];
        console.log(users.length, users[0]);
        setTimeout(() => console.log('later'), 10);
        for (const { name } of users) console.log(name.toUpperCase());
      `,
      [{ stdout: "2 { name: 'Ana', age: 30 }\nANA\nLUIS\nlater\n" }],
      true,
    );
    expect(stdout).toBe("2 { name: 'Ana', age: 30 }\nANA\nLUIS\nlater\n");
    expect(result.checks).toEqual([{ index: 0, passed: true }]);
  });

  it('revisa los tipos con las bibliotecas de TypeScript', async () => {
    const { compiled } = await program('const id: number = "42";\nconsole.log(id);', [], true);
    expect(compiled.types.map((d) => [d.code, d.line])).toEqual([['TS2322', 1]]);
  });

  it('una excepción esperada pasa y una inesperada se ve', async () => {
    const thrown = await program('throw new RangeError("fuera");', [{ throws: 'RangeError' }]);
    expect(thrown.result.checks[0]?.passed).toBe(true);
    const unexpected = await program('JSON.parse("{");', [{ stdout: '' }]);
    expect(unexpected.result.error?.name).toBe('SyntaxError');
  });

  it('los errores de sintaxis llevan su línea', () => {
    const compiled = compileStep({
      files: { 'main.ts': 'const a = 1;\nconst b = ;' },
      entry: 'main.ts',
      mode: 'typescript',
      rules: [],
      typeCheck: false,
    });
    expect(compiled.diagnostics[0]).toMatchObject({ code: 'TS1109', line: 2 });
  });

  it('lo que Angular no admite en un inicializador se reporta', () => {
    const compiled = compileStep({
      files: {
        'app.ts': `import { Component, input, output } from '@angular/core';
@Component({ template: '' })
export class App {
  private a = input(1);
  b = output.required();
}`,
      },
      entry: 'app.ts',
      mode: 'component',
      rules: [],
      typeCheck: false,
    });
    expect(compiled.diagnostics.map((d) => [d.code, d.line])).toEqual([
      ['NG1053', 4],
      ['NG1052', 5],
    ]);
  });
});

describe('el foco en una vista previa que no lo tiene', () => {
  it('manda focus y blur aunque el navegador mueva activeElement sin avisar', () => {
    document.body.innerHTML = '<input id="first" /><input id="second" />';
    const [first, second] = [...document.querySelectorAll('input')];
    // Como en un iframe sin el foco: cambia activeElement, pero no llega ningún evento.
    let active: Element = document.body;
    Object.defineProperty(document, 'activeElement', { configurable: true, get: () => active });
    first!.focus = () => void (active = first!);
    second!.focus = () => void (active = second!);
    second!.blur = () => void (active = document.body);
    const seen: string[] = [];
    for (const input of [first!, second!])
      for (const type of ['focus', 'blur', 'focusout'])
        input.addEventListener(type, () => seen.push(`${input.id} ${type}`));
    focusOn(first!);
    leave(second!);
    delete (document as { activeElement?: Element | null }).activeElement;
    expect(seen).toEqual([
      'first focus',
      'first blur',
      'first focusout',
      'second focus',
      'second blur',
      'second focusout',
    ]);
  });
});
