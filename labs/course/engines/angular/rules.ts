// Las reglas sobre el código de un ejercicio de Angular: se miran en el árbol de TypeScript (qué
// construcciones, llamadas y decoradores usa) y en las plantillas, estén en el decorador o en su
// archivo .html (con una lectura sencilla, sin el compilador de Angular).

import ts from 'typescript6';
import type { AngularRule, RuleResult } from './protocol';

export const RULE_KINDS = [
  'uses-syntax',
  'avoids-syntax',
  'uses-call',
  'avoids-call',
  'uses-decorator',
  'avoids-decorator',
  'avoids-import',
  'template-uses',
  'template-avoids',
] as const;

/** `const`, `let` y `var` no son nodos del árbol: son banderas de la lista de declaraciones. */
const DECLARATION_FLAGS: Readonly<Record<string, ts.NodeFlags | 0>> = {
  ConstKeyword: ts.NodeFlags.Const,
  LetKeyword: ts.NodeFlags.Let,
  VarKeyword: 0,
};

/** Los nombres que acepta `uses-syntax`. */
export function isSyntaxName(name: string): boolean {
  return (
    name in DECLARATION_FLAGS ||
    typeof ts.SyntaxKind[name as keyof typeof ts.SyntaxKind] === 'number'
  );
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

function countSyntax(source: ts.SourceFile, name: string): number {
  let count = 0;
  if (name in DECLARATION_FLAGS) {
    const flag = DECLARATION_FLAGS[name]!;
    walk(source, (node) => {
      if (!ts.isVariableDeclarationList(node)) return;
      const kind = node.flags & ts.NodeFlags.BlockScoped;
      if (flag === 0 ? kind === 0 : kind === flag) count++;
    });
    return count;
  }
  const kind = ts.SyntaxKind[name as keyof typeof ts.SyntaxKind];
  walk(source, (node) => {
    if (node.kind === kind) count++;
  });
  return count;
}

/** La cadena de nombres de lo que se llama: `this.count.set` es `['this', 'count', 'set']`. */
function chain(expression: ts.Expression): string[] {
  if (ts.isIdentifier(expression)) return [expression.text];
  if (expression.kind === ts.SyntaxKind.ThisKeyword) return ['this'];
  if (ts.isPropertyAccessExpression(expression))
    return [...chain(expression.expression), expression.name.text];
  return [''];
}

function countCalls(source: ts.SourceFile, name: string): number {
  const parts = name.split('.');
  let count = 0;
  walk(source, (node) => {
    if (!ts.isCallExpression(node) && !ts.isNewExpression(node)) return;
    const found = chain(node.expression).slice(-parts.length);
    if (found.length === parts.length && found.every((part, i) => part === parts[i])) count++;
  });
  return count;
}

function decoratorName(decorator: ts.Decorator): string {
  const expression = ts.isCallExpression(decorator.expression)
    ? decorator.expression.expression
    : decorator.expression;
  return chain(expression).at(-1) ?? '';
}

function countDecorators(source: ts.SourceFile, name: string): number {
  let count = 0;
  walk(source, (node) => {
    if (ts.isDecorator(node) && decoratorName(node) === name) count++;
  });
  return count;
}

/** Cuántas veces se importa ese nombre (`import { Nombre }` o `import Nombre`). */
function countImports(source: ts.SourceFile, name: string): number {
  let count = 0;
  walk(source, (node) => {
    if (ts.isImportSpecifier(node) && (node.propertyName ?? node.name).text === name) count++;
    else if (ts.isImportClause(node) && node.name?.text === name) count++;
  });
  return count;
}

/** Las plantillas escritas en `@Component({ template: ... })`. */
function inlineTemplates(source: ts.SourceFile): string[] {
  const templates: string[] = [];
  walk(source, (node) => {
    if (!ts.isDecorator(node) || decoratorName(node) !== 'Component') return;
    if (!ts.isCallExpression(node.expression)) return;
    const [options] = node.expression.arguments;
    if (!options || !ts.isObjectLiteralExpression(options)) return;
    for (const property of options.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const key = property.name;
      if (!(ts.isIdentifier(key) || ts.isStringLiteral(key)) || key.text !== 'template') continue;
      const value = property.initializer;
      if (ts.isStringLiteralLike(value)) templates.push(value.text);
      else if (ts.isTemplateExpression(value)) templates.push(value.getText(source));
    }
  });
  return templates;
}

const squeeze = (text: string) => text.replace(/\s+/g, ' ');

function countOccurrences(text: string, part: string): number {
  return part === '' ? 0 : text.split(part).length - 1;
}

/** Evalúa las reglas de un paso sobre sus archivos. */
export function checkRules(
  rules: readonly AngularRule[],
  sources: ReadonlyMap<string, ts.SourceFile>,
  resources: Readonly<Record<string, string>>,
): RuleResult[] {
  return rules.map((rule) => {
    const name = rule.name ?? '';
    const selected = [...sources].filter(([file]) => !rule.file || file === rule.file);
    let count = 0;
    const templates = () =>
      [
        ...selected.flatMap(([, source]) => inlineTemplates(source)),
        ...Object.entries(resources)
          .filter(([file]) => file.endsWith('.html') && (!rule.file || file === rule.file))
          .map(([, text]) => text),
      ].map((text) => squeeze(text.replace(/<!--[\s\S]*?-->/g, '')));
    if (rule.kind.startsWith('template-')) {
      for (const text of templates()) count += countOccurrences(text, squeeze(name));
    } else {
      for (const [, source] of selected) {
        if (rule.kind.endsWith('-syntax')) count += countSyntax(source, name);
        else if (rule.kind.endsWith('-call')) count += countCalls(source, name);
        else if (rule.kind.endsWith('-decorator')) count += countDecorators(source, name);
        else if (rule.kind.endsWith('-import')) count += countImports(source, name);
      }
      // Una llamada también puede estar en la plantilla, como (click)="count.update(...)".
      if (rule.kind.endsWith('-call')) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const call = new RegExp(`(?<![\\w$])${escaped}\\s*\\(`, 'g');
        for (const text of templates()) count += [...text.matchAll(call)].length;
      }
    }
    const avoids = rule.kind.includes('avoids');
    return { ...rule, passed: avoids ? count === 0 : count >= (rule.min ?? 1) };
  });
}
