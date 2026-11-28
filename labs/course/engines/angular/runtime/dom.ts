// Las revisiones sobre lo que se ve en la aplicación y las acciones de un visitante: leer el texto
// visible, comprobar un elemento, hacer clic, escribir, elegir y pulsar teclas.

import type { Action, Failure, RenderCheck } from '../protocol';

/** Los elementos que separan el texto de lo que tienen al lado, como al leer la pantalla. */
const BLOCKS = new Set(
  'ADDRESS ARTICLE ASIDE BLOCKQUOTE BR BUTTON CAPTION DD DETAILS DIALOG DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LEGEND LI MAIN NAV OL OPTION P PRE SECTION SUMMARY TABLE TBODY TD TFOOT TH THEAD TR UL'.split(
    ' ',
  ),
);

export const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim();

function hiddenHere(element: Element): boolean {
  if (element.hasAttribute('hidden')) return true;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return style?.display === 'none' || style?.visibility === 'hidden';
}

/** Si el elemento se ve: ni él ni sus contenedores están ocultos. */
export function isVisible(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement)
    if (hiddenHere(node)) return false;
  return element.isConnected;
}

/** El texto que se ve dentro de un elemento, con los espacios juntos. */
export function textOf(element: Element): string {
  const parts: string[] = [];
  const read = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== 1) return;
    const child = node as Element;
    if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') return;
    if (child !== element && hiddenHere(child)) return;
    const block = BLOCKS.has(child.tagName);
    if (block) parts.push(' ');
    for (const next of child.childNodes) read(next);
    if (block) parts.push(' ');
  };
  read(element);
  return normalize(parts.join(''));
}

export function elements(root: ParentNode, selector: string): Element[] {
  try {
    return [...root.querySelectorAll(selector)];
  } catch {
    return [];
  }
}

function valueOf(element: Element): string {
  if (element instanceof HTMLSelectElement && element.multiple)
    return [...element.selectedOptions].map((option) => option.value).join(',');
  // En un <progress> o un <meter>, `value` es un número.
  return String((element as HTMLInputElement).value ?? '');
}

/** El valor de una propiedad de estilo tal como lo calcula el navegador, para comparar `red` con `rgb(...)`. */
function computedForm(doc: Document, property: string, value: string): string {
  const probe = doc.createElement('div');
  probe.style.setProperty(property, value);
  doc.body.append(probe);
  const computed = doc.defaultView!.getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return computed || value;
}

/** La primera cosa que no cumple la revisión, o null si cumple todo. */
export function evaluateRender(doc: Document, check: RenderCheck): Failure | null {
  const { selector } = check;
  const found = elements(doc.body, selector);
  const fail = (kind: string, expected: string, actual: string, name?: string): Failure => ({
    kind,
    selector,
    expected,
    actual,
    ...(name ? { name } : {}),
  });

  if (check.count !== undefined && found.length !== check.count)
    return fail('count', String(check.count), String(found.length));
  if (check.texts !== undefined) {
    const texts = found.map(textOf);
    const expected = check.texts.map(normalize);
    if (texts.length !== expected.length || texts.some((text, i) => text !== expected[i]))
      return fail('texts', expected.join(' | '), texts.join(' | '));
  }
  if (check.visible === false) return found.some(isVisible) ? fail('hidden', '', '') : null;

  const needsOne = (
    [
      'text',
      'contains',
      'value',
      'checked',
      'disabled',
      'visible',
      'focused',
      'attr',
      'class',
      'noClass',
      'style',
    ] as const
  ).some((key) => check[key] !== undefined);
  const element = found[0];
  if (!element)
    return needsOne || (check.count === undefined && !check.texts)
      ? { kind: 'missing', selector }
      : null;

  if (check.visible === true && !isVisible(element)) return fail('visible', '', '');
  if (check.text !== undefined) {
    const actual = textOf(element);
    if (actual !== normalize(check.text)) return fail('text', normalize(check.text), actual);
  }
  if (check.contains !== undefined) {
    const actual = textOf(element);
    if (!actual.includes(normalize(check.contains)))
      return fail('contains', normalize(check.contains), actual);
  }
  if (check.value !== undefined && valueOf(element) !== check.value)
    return fail('value', check.value, valueOf(element));
  if (check.checked !== undefined && (element as HTMLInputElement).checked !== check.checked)
    return fail(check.checked ? 'checked' : 'unchecked', '', '');
  if (check.disabled !== undefined && element.matches(':disabled') !== check.disabled)
    return fail(check.disabled ? 'disabled' : 'enabled', '', '');
  if (check.focused !== undefined && (doc.activeElement === element) !== check.focused)
    return fail('focused', '', '');
  for (const [name, expected] of Object.entries(check.attr ?? {})) {
    const actual = element.getAttribute(name);
    if (actual !== expected)
      return fail(
        expected === null ? 'noAttr' : actual === null ? 'attrMissing' : 'attr',
        expected ?? '',
        actual ?? '',
        name,
      );
  }
  for (const name of (check.class ?? '').split(' ').filter(Boolean))
    if (!element.classList.contains(name))
      return fail('class', name, element.getAttribute('class') ?? '');
  for (const name of (check.noClass ?? '').split(' ').filter(Boolean))
    if (element.classList.contains(name))
      return fail('noClass', name, element.getAttribute('class') ?? '');
  for (const [property, expected] of Object.entries(check.style ?? {})) {
    // Vale el estilo escrito en el elemento (un enlace como [style.width.%]) o el calculado.
    if ((element as HTMLElement).style?.getPropertyValue(property) === expected) continue;
    const style = doc.defaultView!.getComputedStyle(element);
    const actual = style.getPropertyValue(property);
    if (actual !== computedForm(doc, property, expected) && actual !== expected)
      return fail('style', expected, actual, property);
  }
  return null;
}

/** Escribe el valor sin pasar por lo que Angular ponga encima de la propiedad. */
function setValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  if (setter) setter.call(element, value);
  else element.value = value;
}

const send = (element: Element, type: string) =>
  element.dispatchEvent(new Event(type, { bubbles: true }));

/** Si `act` produjo ese evento en `target`. */
function fires(target: Element, type: string, act: () => void): boolean {
  let fired = false;
  const mark = () => {
    fired = true;
  };
  target.addEventListener(type, mark);
  act();
  target.removeEventListener(type, mark);
  return fired;
}

function announce(target: Element, type: 'focus' | 'blur'): void {
  target.dispatchEvent(new FocusEvent(type));
  const bubbling = type === 'focus' ? 'focusin' : 'focusout';
  target.dispatchEvent(new FocusEvent(bubbling, { bubbles: true }));
}

/**
 * Lleva el foco al elemento como lo haría el visitante. La vista previa corre en un iframe que no
 * tiene el foco: ahí el navegador mueve `activeElement` sin mandar los eventos, así que se mandan
 * aquí, incluido el `blur` de lo que lo tenía.
 */
export function focusOn(element: HTMLElement): void {
  const doc = element.ownerDocument;
  const previous = doc.activeElement;
  if (previous === element) return;
  if (fires(element, 'focus', () => element.focus()) || doc.activeElement !== element) return;
  if (previous && previous !== doc.body) announce(previous, 'blur');
  announce(element, 'focus');
}

/** Quita el foco del elemento (lo enfoca antes si no lo tiene), con su evento. */
export function leave(element: HTMLElement): void {
  focusOn(element);
  if (!fires(element, 'blur', () => element.blur())) announce(element, 'blur');
}

export type DomAction = Exclude<
  Action,
  { readonly navigate: string } | { readonly back: true } | { readonly wait: number }
>;

/** Hace una acción del visitante; si no se puede, dice por qué. */
export function perform(doc: Document, action: DomAction): Failure | null {
  const selector =
    'click' in action
      ? action.click
      : 'type' in action
        ? action.type
        : 'select' in action
          ? action.select
          : 'press' in action
            ? action.press
            : 'focus' in action
              ? action.focus
              : 'blur' in action
                ? action.blur
                : action.submit;
  const nth = 'nth' in action ? (action.nth ?? 0) : 0;
  const element = elements(doc.body, selector)[nth] as HTMLElement | undefined;
  if (!element) return { kind: 'missing', selector };
  const blocked = element.matches(':disabled') ? { kind: 'actionDisabled', selector } : null;

  if ('click' in action) {
    if (blocked) return blocked;
    element.click();
  } else if ('type' in action) {
    if (blocked) return blocked;
    focusOn(element);
    setValue(element as HTMLInputElement, action.text);
    send(element, 'input');
    send(element, 'change');
  } else if ('select' in action) {
    if (blocked) return blocked;
    const select = element as HTMLSelectElement;
    const wanted = Array.isArray(action.value) ? action.value : [action.value as string];
    const options = [...select.options];
    const matches = wanted.map((value) =>
      options.find((option) => option.value === value || textOf(option) === value),
    );
    if (matches.some((option) => !option))
      return { kind: 'noOption', selector, expected: wanted.join(', ') };
    focusOn(select);
    if (select.multiple) for (const option of options) option.selected = matches.includes(option);
    else select.selectedIndex = options.indexOf(matches[0]!);
    send(select, 'input');
    send(select, 'change');
  } else if ('press' in action) {
    if (blocked) return blocked;
    focusOn(element);
    const init = { key: action.key, bubbles: true, cancelable: true };
    const proceed = element.dispatchEvent(new KeyboardEvent('keydown', init));
    element.dispatchEvent(new KeyboardEvent('keyup', init));
    // Enter en un campo de un formulario lo envía, como en el navegador.
    if (proceed && action.key === 'Enter' && element instanceof HTMLInputElement)
      element.form?.requestSubmit();
  } else if ('focus' in action) {
    focusOn(element);
  } else if ('blur' in action) {
    leave(element);
  } else {
    (element.closest('form') ?? (element as HTMLFormElement)).requestSubmit();
  }
  return null;
}
