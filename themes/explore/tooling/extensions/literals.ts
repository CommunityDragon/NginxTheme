// Values as JS source, for the modules and the boot code the games' tables are written into.
export const S = JSON.stringify;
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** a regex source as a literal (V8 escapes its "/") */
export const re = (src: string) => `/${new RegExp(src).source}/`;
