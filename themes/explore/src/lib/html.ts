// HTML escaping for the text a template literal puts into innerHTML.

/** HTML-escapes text for innerHTML. The boot script has a copy of this module bundled in
 *  (src/boot/dom.ts), so keep it dependency-free. */
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
