// La dirección de la aplicación en memoria: el iframe del curso no tiene una dirección propia que se
// pueda cambiar, así que el enrutador de Angular navega sobre esta lista (con atrás y adelante) y la
// lección enseña la dirección actual.

import type * as Common from '@angular/common';

export interface MemoryLocation {
  readonly strategy: Common.LocationStrategy;
  /** La dirección actual, como `/users/3?tab=1`. */
  url(): string;
}

export function memoryLocation(
  common: typeof Common,
  initial: string,
  onChange: (url: string) => void,
): MemoryLocation {
  interface Entry {
    readonly url: string;
    readonly state: unknown;
  }
  const history: Entry[] = [{ url: initial || '/', state: null }];
  let index = 0;
  const listeners: ((event: { type: string; state: unknown }) => void)[] = [];
  const current = () => history[index]!;
  const build = (path: string, query: string) =>
    `${path}${query ? (query.startsWith('?') ? query : `?${query}`) : ''}`;

  const move = (delta: number) => {
    const next = index + delta;
    if (next < 0 || next >= history.length || delta === 0) return;
    index = next;
    onChange(current().url);
    for (const listener of listeners) listener({ type: 'popstate', state: current().state });
  };

  class Memory extends common.LocationStrategy {
    override path(includeHash = false): string {
      const { url } = current();
      return includeHash ? url : (url.split('#')[0] ?? '');
    }
    override prepareExternalUrl(internal: string): string {
      return internal.startsWith('/') ? internal : `/${internal}`;
    }
    override getState(): unknown {
      return current().state;
    }
    override pushState(state: unknown, _title: string, url: string, query: string): void {
      history.splice(index + 1);
      history.push({ url: this.prepareExternalUrl(build(url, query)), state });
      index = history.length - 1;
      onChange(current().url);
    }
    override replaceState(state: unknown, _title: string, url: string, query: string): void {
      history[index] = { url: this.prepareExternalUrl(build(url, query)), state };
      onChange(current().url);
    }
    override forward(): void {
      move(1);
    }
    override back(): void {
      move(-1);
    }
    override historyGo(relative = 0): void {
      move(relative);
    }
    override onPopState(listener: (event: { type: string; state: unknown }) => void): void {
      listeners.push(listener);
    }
    override getBaseHref(): string {
      return '/';
    }
  }

  return { strategy: new Memory(), url: () => current().url };
}
