// Los transformadores de TypeScript del curso de Angular.
//
// En JIT, Angular no sabe que un campo `name = input('x')` es una entrada: en AOT lo detecta el
// compilador, y en JIT lo hace un transformador de TypeScript que agrega decoradores. Este es el del
// curso, con las mismas reglas que la transformación oficial de Angular
// (packages/compiler-cli/src/ngtsc/transform/jit en su repositorio); tools/angular-aot/oracle.mjs
// comprueba que las dos agreguen los mismos decoradores. El otro transformador pone una guarda en cada
// ciclo, para que uno infinito termine con un error en lugar de colgar la página.

import ts from 'typescript6';

const CORE = '@angular/core';
const INTEROP = '@angular/core/rxjs-interop';

type Api =
  | 'input'
  | 'model'
  | 'output'
  | 'outputFromObservable'
  | 'viewChild'
  | 'viewChildren'
  | 'contentChild'
  | 'contentChildren';

/** Las funciones que Angular reconoce como inicializadores de un campo, y su paquete. */
const APIS: Readonly<Record<Api, string>> = {
  input: CORE,
  model: CORE,
  output: CORE,
  outputFromObservable: INTEROP,
  viewChild: CORE,
  viewChildren: CORE,
  contentChild: CORE,
  contentChildren: CORE,
};

const QUERY_DECORATORS: Partial<Record<Api, string>> = {
  viewChild: 'ViewChild',
  viewChildren: 'ViewChildren',
  contentChild: 'ContentChild',
  contentChildren: 'ContentChildren',
};

/** Algo que el compilador de Angular rechaza, con su código `NG`. */
export interface Problem {
  readonly node: ts.Node;
  readonly code: string;
  readonly message: string;
}

interface Imports {
  /** Nombre local → de dónde viene y cómo se llama allá. */
  readonly named: ReadonlyMap<string, { readonly from: string; readonly name: string }>;
  /** `import * as core from '@angular/core'`. */
  readonly namespaces: ReadonlyMap<string, string>;
}

function readImports(source: ts.SourceFile): Imports {
  const named = new Map<string, { from: string; name: string }>();
  const namespaces = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (!ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const from = statement.moduleSpecifier.text;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) namespaces.set(bindings.name.text, from);
    else
      for (const element of bindings.elements)
        named.set(element.name.text, {
          from,
          name: (element.propertyName ?? element.name).text,
        });
  }
  return { named, namespaces };
}

function isApi(name: string): name is Api {
  return Object.hasOwn(APIS, name);
}

interface ApiCall {
  readonly api: Api;
  readonly required: boolean;
  readonly call: ts.CallExpression;
}

/** Si la expresión llama a un inicializador de Angular: `input()`, `input.required()`, `core.model()`... */
export function matchApi(expression: ts.Expression, imports: Imports): ApiCall | null {
  if (
    ts.isAsExpression(expression) ||
    ts.isParenthesizedExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isNonNullExpression(expression)
  )
    return matchApi(expression.expression, imports);
  if (!ts.isCallExpression(expression)) return null;
  const callee = expression.expression;

  const fromName = (local: ts.Identifier): Api | null => {
    const found = imports.named.get(local.text);
    return found && isApi(found.name) && APIS[found.name] === found.from ? found.name : null;
  };
  const fromNamespace = (space: ts.Identifier, name: string): Api | null =>
    isApi(name) && imports.namespaces.get(space.text) === APIS[name] ? name : null;
  const result = (api: Api | null, required: boolean): ApiCall | null =>
    api ? { api, required, call: expression } : null;

  if (ts.isIdentifier(callee)) return result(fromName(callee), false);
  if (!ts.isPropertyAccessExpression(callee)) return null;
  const target = callee.expression;
  const name = callee.name.text;
  if (ts.isIdentifier(target)) {
    if (name === 'required') {
      const api = fromName(target);
      if (api) return result(api, true);
    }
    return result(fromNamespace(target, name), false);
  }
  if (
    name === 'required' &&
    ts.isPropertyAccessExpression(target) &&
    ts.isIdentifier(target.expression)
  )
    return result(fromNamespace(target.expression, target.name.text), true);
  return null;
}

/** Los nombres de los decoradores de `@angular/core` que trae un nodo. */
function angularDecorators(node: ts.Node, imports: Imports): string[] {
  if (!ts.canHaveDecorators(node)) return [];
  return (ts.getDecorators(node) ?? []).flatMap((decorator) => {
    const expression = ts.isCallExpression(decorator.expression)
      ? decorator.expression.expression
      : decorator.expression;
    if (ts.isIdentifier(expression)) {
      const found = imports.named.get(expression.text);
      return found?.from === CORE ? [found.name] : [];
    }
    if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression))
      return imports.namespaces.get(expression.expression.text) === CORE
        ? [expression.name.text]
        : [];
    return [];
  });
}

/** El `alias` de las opciones, que debe poder leerse sin ejecutar nada. */
function aliasOf(
  options: ts.Expression | undefined,
  report: (problem: Problem) => void,
): string | undefined {
  if (!options) return undefined;
  if (!ts.isObjectLiteralExpression(options)) {
    report({
      node: options,
      code: 'NG1010',
      message: 'Argument needs to be an object literal that is statically analyzable.',
    });
    return undefined;
  }
  for (const property of options.properties) {
    if (!ts.isPropertyAssignment(property)) continue;
    const key = property.name;
    if (!(ts.isIdentifier(key) || ts.isStringLiteral(key)) || key.text !== 'alias') continue;
    if (ts.isStringLiteralLike(property.initializer)) return property.initializer.text;
    report({
      node: property.initializer,
      code: 'NG1010',
      message: 'Alias needs to be a string that is statically analyzable.',
    });
  }
  return undefined;
}

/**
 * El transformador de los inicializadores de Angular. Reporta en `report` lo que el compilador de
 * Angular también rechazaría.
 */
export function initializerTransform(
  report: (problem: Problem) => void,
): ts.TransformerFactory<ts.SourceFile> {
  return (context) => (source) => {
    const { factory } = context;
    const imports = readImports(source);

    // `require("@angular/core").Input(...)`: el arnés da `require`, y así no hay que agregar imports.
    const decorator = (name: string, args: ts.Expression[]) =>
      factory.createDecorator(
        factory.createCallExpression(
          factory.createPropertyAccessExpression(
            factory.createCallExpression(factory.createIdentifier('require'), undefined, [
              factory.createStringLiteral(CORE),
            ]),
            name,
          ),
          undefined,
          args,
        ),
      );
    const object = (fields: Readonly<Record<string, ts.Expression>>) =>
      factory.createObjectLiteralExpression(
        Object.entries(fields).map(([key, value]) => factory.createPropertyAssignment(key, value)),
      );
    const boolean = (value: boolean) => (value ? factory.createTrue() : factory.createFalse());

    function decoratorsFor(member: ts.PropertyDeclaration): ts.Decorator[] {
      if (!member.initializer) return [];
      if (!(ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) {
        if (ts.isPrivateIdentifier(member.name) && matchApi(member.initializer, imports))
          report({
            node: member,
            code: 'NG1053',
            message: 'Angular initializer APIs cannot be used on private members.',
          });
        return [];
      }
      const found = matchApi(member.initializer, imports);
      if (!found) return [];
      const { api, required, call } = found;
      const existing = angularDecorators(member, imports);
      const query = QUERY_DECORATORS[api];
      const taken = query
        ? existing.some((name) => Object.values(QUERY_DECORATORS).includes(name))
        : api === 'input'
          ? existing.includes('Input')
          : api === 'model'
            ? existing.includes('Input') || existing.includes('Output')
            : existing.includes('Output');
      if (taken) return [];
      const isPrivate = (ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Private) !== 0;
      if (isPrivate && !query) {
        report({
          node: member,
          code: 'NG1053',
          message: `Cannot use "${api}" on a class member that is declared as private.`,
        });
        return [];
      }
      const name = member.name.text;

      if (query) {
        const [locator, options] = call.arguments;
        if (!locator) {
          report({ node: call, code: 'NG1010', message: 'No locator specified.' });
          return [];
        }
        return [
          decorator(query, [
            locator,
            factory.createObjectLiteralExpression([
              ...(options ? [factory.createSpreadAssignment(options)] : []),
              factory.createPropertyAssignment('isSignal', factory.createTrue()),
            ]),
          ]),
        ];
      }
      if (api === 'output' || api === 'outputFromObservable') {
        if (required) {
          report({ node: call, code: 'NG1052', message: 'Output does not support ".required()".' });
          return [];
        }
        const options = api === 'output' ? call.arguments[0] : call.arguments[1];
        const alias = aliasOf(options, report) ?? name;
        return [decorator('Output', [factory.createStringLiteral(alias)])];
      }
      const options = required ? call.arguments[0] : call.arguments[1];
      const alias = aliasOf(options, report) ?? name;
      const input = decorator('Input', [
        object({
          isSignal: factory.createTrue(),
          alias: factory.createStringLiteral(alias),
          required: boolean(required),
        }),
      ]);
      if (api === 'input') return [input];
      return [input, decorator('Output', [factory.createStringLiteral(`${alias}Change`)])];
    }

    const visit = (node: ts.Node): ts.Node => {
      if (
        ts.isClassDeclaration(node) &&
        angularDecorators(node, imports).some(
          (name) => name === 'Component' || name === 'Directive',
        )
      ) {
        let changed = false;
        const members = node.members.map((member) => {
          if (!ts.isPropertyDeclaration(member)) return member;
          const added = decoratorsFor(member);
          if (added.length === 0) return member;
          changed = true;
          return factory.updatePropertyDeclaration(
            member,
            [...added, ...(member.modifiers ?? [])],
            member.name,
            member.questionToken ?? member.exclamationToken,
            member.type,
            member.initializer,
          );
        });
        const updated = changed
          ? factory.updateClassDeclaration(
              node,
              node.modifiers,
              node.name,
              node.typeParameters,
              node.heritageClauses,
              members,
            )
          : node;
        return ts.visitEachChild(updated, visit, context);
      }
      return ts.visitEachChild(node, visit, context);
    };
    return ts.visitNode(source, visit, ts.isSourceFile);
  };
}

/** Las vueltas que puede dar un ciclo antes de que se considere infinito. */
export const LOOP_LIMIT = 1_000_000;

/** Pone en cada ciclo un contador que lanza `CourseLoopError` al pasar del límite. */
export function loopGuards(limit = LOOP_LIMIT): ts.TransformerFactory<ts.SourceFile> {
  return (context) => (source) => {
    const { factory } = context;
    let sequence = 0;

    function guard(loop: ts.IterationStatement, labels: readonly ts.Identifier[]): ts.Statement {
      const counter = factory.createUniqueName(`vueltas${++sequence}`);
      const visited = ts.visitEachChild(loop, visit, context) as ts.IterationStatement;
      const check = factory.createIfStatement(
        factory.createBinaryExpression(
          factory.createPrefixUnaryExpression(ts.SyntaxKind.PlusPlusToken, counter),
          ts.SyntaxKind.GreaterThanToken,
          factory.createNumericLiteral(limit),
        ),
        factory.createThrowStatement(
          factory.createCallExpression(
            factory.createPropertyAccessExpression(factory.createIdentifier('Object'), 'assign'),
            undefined,
            [
              factory.createNewExpression(factory.createIdentifier('Error'), undefined, [
                factory.createStringLiteral(`Infinite loop: more than ${limit} iterations.`),
              ]),
              factory.createObjectLiteralExpression([
                factory.createPropertyAssignment(
                  'name',
                  factory.createStringLiteral('CourseLoopError'),
                ),
              ]),
            ],
          ),
        ),
      );
      const body = ts.isBlock(visited.statement)
        ? factory.updateBlock(visited.statement, [check, ...visited.statement.statements])
        : factory.createBlock([check, visited.statement], true);
      let statement: ts.Statement = withBody(visited, body);
      for (const label of [...labels].reverse())
        statement = factory.createLabeledStatement(label, statement);
      const declare = factory.createVariableStatement(
        undefined,
        factory.createVariableDeclarationList(
          [
            factory.createVariableDeclaration(
              counter,
              undefined,
              undefined,
              factory.createNumericLiteral(0),
            ),
          ],
          ts.NodeFlags.Let,
        ),
      );
      return factory.createBlock([declare, statement], true);
    }

    function withBody(loop: ts.IterationStatement, body: ts.Statement): ts.IterationStatement {
      if (ts.isForStatement(loop))
        return factory.updateForStatement(
          loop,
          loop.initializer,
          loop.condition,
          loop.incrementor,
          body,
        );
      if (ts.isForOfStatement(loop))
        return factory.updateForOfStatement(
          loop,
          loop.awaitModifier,
          loop.initializer,
          loop.expression,
          body,
        );
      if (ts.isForInStatement(loop))
        return factory.updateForInStatement(loop, loop.initializer, loop.expression, body);
      if (ts.isWhileStatement(loop))
        return factory.updateWhileStatement(loop, loop.expression, body);
      return factory.updateDoStatement(
        loop as ts.DoStatement,
        body,
        (loop as ts.DoStatement).expression,
      );
    }

    const isLoop = (node: ts.Node): node is ts.IterationStatement =>
      ts.isIterationStatement(node, false);

    const visit = (node: ts.Node): ts.Node => {
      if (ts.isLabeledStatement(node)) {
        const labels: ts.Identifier[] = [];
        let inner: ts.Statement = node;
        while (ts.isLabeledStatement(inner)) {
          labels.push(inner.label);
          inner = inner.statement;
        }
        if (isLoop(inner)) return guard(inner, labels);
      }
      if (isLoop(node)) return guard(node, []);
      return ts.visitEachChild(node, visit, context);
    };
    return ts.visitNode(source, visit, ts.isSourceFile);
  };
}
