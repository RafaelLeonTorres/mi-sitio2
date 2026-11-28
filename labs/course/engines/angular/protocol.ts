// Lo que se pasan la lección, el worker que compila (compile.ts) y el iframe que corre la aplicación
// (runtime/): los archivos de un paso, sus revisiones y los resultados. Solo tipos, sin dependencias:
// lo leen también las pruebas de lecciones en Node.

export type AngularMode = 'component' | 'typescript';

/** Lo propio de un paso de Angular, como lo escribe el YAML. */
export interface AngularStepData {
  /** El archivo principal: el que exporta la clase App (o el que corre, en TypeScript). */
  readonly entry?: string;
  readonly checks?: readonly Check[];
  /** El servidor simulado que responde al HttpClient del paso. */
  readonly backend?: Backend;
  /** La dirección con la que arranca la aplicación (el enrutador). */
  readonly url?: string;
  /** En TypeScript: los errores de tipos que debe haber (`none`, o sus códigos). */
  readonly types?: { readonly errors: 'none' | readonly string[] };
}

/** Una revisión de lo que se ve. Cada clave que traiga se comprueba sobre el primer elemento. */
export interface RenderCheck {
  readonly selector: string;
  /** El texto visible, con los espacios juntos. */
  readonly text?: string;
  /** El texto de cada elemento que coincide, en orden. */
  readonly texts?: readonly string[];
  readonly contains?: string;
  readonly count?: number;
  /** El valor de un campo. */
  readonly value?: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly visible?: boolean;
  readonly focused?: boolean;
  /** Atributos con ese valor; `null`, que no esté. */
  readonly attr?: Readonly<Record<string, string | null>>;
  /** Clases que debe tener (separadas por espacios)... */
  readonly class?: string;
  /** ...y clases que no debe tener. */
  readonly noClass?: string;
  /** Propiedades de estilo calculadas. */
  readonly style?: Readonly<Record<string, string>>;
}

/** Algo que hace el visitante sobre la aplicación, antes de la siguiente revisión. */
export type Action =
  | { readonly click: string; readonly nth?: number }
  | { readonly type: string; readonly text: string; readonly nth?: number }
  | { readonly select: string; readonly value: string | readonly string[] }
  | { readonly press: string; readonly key: string }
  | { readonly focus: string }
  | { readonly blur: string }
  | { readonly submit: string }
  | { readonly wait: number }
  | { readonly navigate: string }
  | { readonly back: true };

export interface ConsoleCheck {
  /** La consola no tiene errores. */
  readonly errors?: 'none';
  /** Exactamente estos mensajes de console.log, en orden. */
  readonly logs?: readonly string[];
  /** Algún mensaje contiene este texto. */
  readonly contains?: string;
  /** Hubo un error con este código (`NG0303`). */
  readonly error?: string;
}

/** Una petición que la aplicación debe haber hecho al servidor simulado. */
export interface RequestCheck {
  readonly url: string;
  readonly method?: string;
  readonly params?: Readonly<Record<string, string>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  /** Cuántas veces; sin él, al menos una. */
  readonly count?: number;
}

/** Una revisión: solo una de sus claves, más `within` si el cambio tarda. */
export interface Check {
  readonly render?: RenderCheck;
  readonly interact?: readonly Action[];
  readonly console?: ConsoleCheck;
  readonly requests?: RequestCheck;
  /** La dirección del enrutador. */
  readonly url?: string;
  /** En TypeScript: lo que imprime el programa, con el salto de línea final. */
  readonly stdout?: string;
  /** En TypeScript: algo que debe salir en la salida. */
  readonly contains?: string;
  /** En TypeScript: la excepción que debe lanzar (su nombre o parte de su mensaje). */
  readonly throws?: string;
  /** Cuánto se espera, en milisegundos, a que la revisión pase. */
  readonly within?: number;
}

export interface Route {
  /** GET si falta; en una colección, sin método responde a todos. */
  readonly method?: string;
  /** La ruta, con parámetros como `/api/users/:id`. */
  readonly path: string;
  readonly status?: number;
  readonly body?: unknown;
  /** Una colección de `data`: el servidor la lista, la busca, la agrega, la cambia y la borra. */
  readonly collection?: string;
  readonly delay?: number;
  /** Las primeras `fail` peticiones fallan (con `status`, o 500). */
  readonly fail?: number;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface Backend {
  /** La latencia de todas las rutas, en milisegundos. */
  readonly delay?: number;
  readonly data?: Readonly<Record<string, readonly unknown[]>>;
  readonly routes: readonly Route[];
}

/** Una regla sobre el código (rules.ts). */
export interface AngularRule {
  readonly kind: string;
  readonly name?: string;
  readonly min?: number;
  /** Solo en ese archivo. */
  readonly file?: string;
}

export interface RuleResult extends AngularRule {
  readonly passed: boolean;
}

export interface Diagnostic {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  /** `TS1005`, `NG1053`... */
  readonly code: string;
  readonly message: string;
}

export interface CompileRequest {
  readonly files: Readonly<Record<string, string>>;
  readonly entry: string;
  readonly mode: AngularMode;
  readonly rules: readonly AngularRule[];
  /** Revisar los tipos (los ejercicios de TypeScript). */
  readonly typeCheck: boolean;
}

export interface CompileResult {
  /** El JavaScript (CommonJS) de cada archivo .ts, por su ruta sin extensión. */
  readonly modules: Readonly<Record<string, string>>;
  /** Las plantillas y hojas de estilo, por su nombre. */
  readonly resources: Readonly<Record<string, string>>;
  /** Errores que impiden correr: de sintaxis, o de lo que Angular no admite. */
  readonly diagnostics: readonly Diagnostic[];
  readonly types: readonly Diagnostic[];
  readonly rules: readonly RuleResult[];
}

export interface RunRequest {
  readonly mode: AngularMode;
  readonly modules: Readonly<Record<string, string>>;
  readonly resources: Readonly<Record<string, string>>;
  /** El módulo principal (sin extensión). */
  readonly entry: string;
  readonly checks: readonly Check[];
  readonly backend?: Backend;
  readonly url?: string;
}

export type LogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug';

export interface LogEntry {
  readonly level: LogLevel;
  readonly text: string;
}

/** Por qué no pasó una revisión; la lección lo dice en el idioma de la página. */
export interface Failure {
  readonly kind: string;
  readonly selector?: string;
  /** El atributo o la propiedad de estilo. */
  readonly name?: string;
  readonly expected?: string;
  readonly actual?: string;
}

export interface CheckOutcome {
  readonly index: number;
  readonly passed: boolean;
  readonly failure?: Failure;
}

export interface RunError {
  /** El nombre del error; los del curso empiezan con `Course`. */
  readonly name: string;
  readonly message: string;
}

export interface RunResult {
  /** Hasta la primera que falla. */
  readonly checks: readonly CheckOutcome[];
  /** La aplicación o el programa no arrancó. */
  readonly error?: RunError;
}

/** Lo que el iframe le manda a la lección por su puerto. */
export type FrameMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'log'; readonly entry: LogEntry }
  | { readonly type: 'url'; readonly url: string }
  | { readonly type: 'result'; readonly result: RunResult }
  | { readonly type: 'fail'; readonly message: string };
