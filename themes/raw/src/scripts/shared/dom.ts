// Shorthands for finding elements. The search chunk bundles its own copy of this module
// (ownSearchCopies in vite.config.ts), so it does not depend on the page script.

/** The first element matching a CSS selector. Callers rely on it existing (no null check). */
export const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector(selector) as T;

/** Every element matching a CSS selector, as an array. */
export const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];
