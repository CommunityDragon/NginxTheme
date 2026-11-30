// Values as JS source, for the modules and the boot code the games' tables are written into.
/** JSON.stringify: a value as JS source */
export const toSource = JSON.stringify;
/** `text` with every regex metacharacter escaped, so a RegExp matches it literally */
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** a regex source as a literal (V8 escapes its "/") */
export const regexLiteral = (src: string) => `/${new RegExp(src).source}/`;
