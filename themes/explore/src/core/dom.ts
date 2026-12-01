// Shared handles for the core modules (bundled into the one core chunk).
/** the page's window.CD (boot) */
export const CD = window.CD;
/** document, as a short name the minifier can shorten */
export const doc = document;
/** the <html> element's classes, where boot keeps the page's state */
export const htmlClasses = doc.documentElement.classList;
/** whether <html> has the class */
export const hasClass = (className: string) => htmlClasses.contains(className);

/** the element with this id, or null */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  doc.getElementById(id) as T | null;

/** the element's viewport rect */
export const rectOf = (element: Element) => element.getBoundingClientRect();
