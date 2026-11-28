// Compila los archivos de un paso de Angular: cada .ts a CommonJS (con los transformadores del curso),
// las reglas sobre el código y, en los ejercicios de TypeScript, la comprobación de tipos con las
// bibliotecas de TypeScript. Corre en el worker del navegador y en las pruebas de lecciones.

import ts from 'typescript6';
import type { CompileRequest, CompileResult, Diagnostic } from './protocol';
import { checkRules } from './rules';
import { initializerTransform, loopGuards, type Problem } from './transform';

/** Lo mismo que usa un proyecto de Angular, salvo que sale CommonJS para que el arnés lo cargue. */
export const TRANSPILE_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  experimentalDecorators: true,
  useDefineForClassFields: false,
  esModuleInterop: true,
};

const CHECK_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  noEmit: true,
  experimentalDecorators: true,
  useDefineForClassFields: false,
  lib: ['lib.es2022.d.ts', 'lib.decorators.d.ts', 'lib.decorators.legacy.d.ts'],
  types: [],
  skipLibCheck: true,
};

/** Lo del entorno que usan los ejercicios, sin la biblioteca entera del navegador. */
export const GLOBALS = `interface Console {
  log(...data: unknown[]): void;
  info(...data: unknown[]): void;
  warn(...data: unknown[]): void;
  error(...data: unknown[]): void;
  debug(...data: unknown[]): void;
  table(data: unknown): void;
}
declare const console: Console;
declare function setTimeout(callback: () => void, ms?: number): number;
declare function clearTimeout(id: number | undefined): void;
declare function queueMicrotask(callback: () => void): void;
`;

const ROOT = '/course/';
const LIB = '/lib/';

export type Libs = Readonly<Record<string, string>>;

/** Los archivos de las bibliotecas ya leídos: se parsean una vez por carga. */
const parsedLibs = new WeakMap<Libs, Map<string, ts.SourceFile>>();

function location(file: ts.SourceFile, start: number) {
  const { line, character } = file.getLineAndCharacterOfPosition(start);
  return { line: line + 1, column: character + 1 };
}

function fromTypeScript(diagnostic: ts.Diagnostic, fallback: string): Diagnostic {
  const { file, start } = diagnostic;
  const where = file && start !== undefined ? location(file, start) : { line: 1, column: 1 };
  return {
    file: file ? file.fileName.replace(ROOT, '') : fallback,
    ...where,
    code: `TS${diagnostic.code}`,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
  };
}

/** Los errores de tipos de los archivos del paso. */
export function typeCheck(files: Readonly<Record<string, string>>, libs: Libs): Diagnostic[] {
  const virtual = new Map<string, string>([
    ...Object.entries(files).map(([name, text]) => [`${ROOT}${name}`, text] as const),
    [`${ROOT}course-globals.d.ts`, GLOBALS],
  ]);
  let cache = parsedLibs.get(libs);
  if (!cache) parsedLibs.set(libs, (cache = new Map()));
  const read = (path: string): string | undefined =>
    virtual.get(path) ?? (path.startsWith(LIB) ? libs[path.slice(LIB.length)] : undefined);
  const host: ts.CompilerHost = {
    getSourceFile: (path, languageVersion) => {
      const cached = cache.get(path);
      if (cached) return cached;
      const text = read(path);
      if (text === undefined) return undefined;
      const file = ts.createSourceFile(path, text, languageVersion, true);
      if (path.startsWith(LIB)) cache.set(path, file);
      return file;
    },
    getDefaultLibFileName: () => `${LIB}lib.es2022.d.ts`,
    getDefaultLibLocation: () => LIB.slice(0, -1),
    writeFile: () => undefined,
    getCurrentDirectory: () => ROOT.slice(0, -1),
    getCanonicalFileName: (path) => path,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (path) => read(path) !== undefined,
    readFile: read,
  };
  const program = ts.createProgram({
    rootNames: [...virtual.keys()].filter((path) => path.endsWith('.ts')),
    options: CHECK_OPTIONS,
    host,
  });
  const found = [
    ...program.getOptionsDiagnostics(),
    ...program.getGlobalDiagnostics(),
    ...Object.keys(files)
      .filter((name) => name.endsWith('.ts'))
      .flatMap((name) => {
        const file = program.getSourceFile(`${ROOT}${name}`);
        if (!file) return [];
        return [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)];
      }),
  ];
  return found.map((diagnostic) => fromTypeScript(diagnostic, Object.keys(files)[0] ?? ''));
}

export function compileStep(request: CompileRequest, libs?: Libs): CompileResult {
  const modules: Record<string, string> = {};
  const resources: Record<string, string> = {};
  const diagnostics: Diagnostic[] = [];
  const sources = new Map<string, ts.SourceFile>();

  for (const [name, text] of Object.entries(request.files)) {
    if (!name.endsWith('.ts')) {
      resources[name] = text;
      continue;
    }
    const source = ts.createSourceFile(name, text, ts.ScriptTarget.ES2022, true);
    sources.set(name, source);
    const problems: Problem[] = [];
    const output = ts.transpileModule(text, {
      fileName: name,
      compilerOptions: TRANSPILE_OPTIONS,
      reportDiagnostics: true,
      transformers: {
        before: [initializerTransform((problem) => problems.push(problem)), loopGuards()],
      },
    });
    for (const diagnostic of output.diagnostics ?? [])
      diagnostics.push(fromTypeScript(diagnostic, name));
    for (const problem of problems)
      diagnostics.push({
        file: name,
        ...location(source, problem.node.getStart(source)),
        code: problem.code,
        message: problem.message,
      });
    modules[name.slice(0, -'.ts'.length)] = output.outputText;
  }

  let types: Diagnostic[] = [];
  if (request.typeCheck && diagnostics.length === 0) {
    if (!libs) throw new Error('Faltan las bibliotecas de TypeScript para revisar los tipos.');
    types = typeCheck(request.files, libs);
  }
  return {
    modules,
    resources,
    diagnostics,
    types,
    rules: checkRules(request.rules, sources, resources),
  };
}
