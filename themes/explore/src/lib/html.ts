/** HTML-escapes the text a template literal puts into innerHTML. The boot script has a copy of this
 *  module bundled in (src/boot/dom.ts), so keep it dependency-free. */
export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
