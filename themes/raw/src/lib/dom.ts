// Shorthands for finding elements. The search chunk bundles its own copy (ownSearchCopies in
// vite.config.ts).

export const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T
export const $$ = <T extends Element = HTMLElement>(s: string) => [
  ...document.querySelectorAll<T>(s),
]
