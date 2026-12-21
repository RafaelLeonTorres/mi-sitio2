// PostgreSQL vuelve minúsculas los identificadores sin comillas: `AS OrderCount` llega de regreso
// como `ordercount`. Esto recupera la mayúscula tal como quedó escrita en el código, para que los
// resultados se muestren con los nombres que escribió el visitante. Los nombres se leen del código
// con los interiores de cadenas, comentarios e identificadores entre comillas dobles vaciados
// (codeMask de translate.ts): lo que hay dentro de ellos no nombra una columna.

import { codeMask } from './translate';

// Un nombre escrito en el código: [Nombre], "Nombre" o pelado (Name). Al recorrer de izquierda a
// derecha, la primera forma escrita es la que aparece primero en el código. Los corchetes se quedan
// en el mask; el interior de "..." queda vacío, así que ese nombre se toma de source en la misma
// posición.
const WRITTEN = /\[[^[\]\r\n]+\]|"[^"\n]*"|[A-Za-z_][A-Za-z0-9_]*/g;

/**
 * Las columnas con la mayúscula con que se escribieron. Una columna toda en minúsculas que también
 * aparece en el código recibe su primera forma escrita; lo demás se queda como está (`?column?`,
 * nombres que no aparecen en el código).
 */
export function restoreColumnCase(columns: readonly string[], source: string): string[] {
  const mask = codeMask(source);
  const written = new Map<string, string>();
  for (const found of mask.matchAll(WRITTEN)) {
    const text = found[0];
    const name = text.startsWith('[')
      ? text.slice(1, -1)
      : text.startsWith('"')
        ? source.slice(found.index + 1, found.index + text.length - 1)
        : text;
    const key = name.toLowerCase();
    if (name && !written.has(key)) written.set(key, name);
  }
  return columns.map((column) => {
    const key = column.toLowerCase();
    return column === key && written.has(key) ? written.get(key)! : column;
  });
}
