// Shared handles for the core modules (bundled into the one core chunk).
export const CD = window.CD;
export const d = document;
export const cl = d.documentElement.classList;
export const has = (c: string) => cl.contains(c);
export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  d.getElementById(id) as T | null;
export const br = (el: Element) => el.getBoundingClientRect();
