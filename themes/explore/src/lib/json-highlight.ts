// JSON text to highlighted markup: keys, strings, booleans and numbers each in a span the tool
// views' sheet colours (styles/tool-views.css).

// lib/html.ts's escapeHtml, plus '; the patterns below match the escaped quote
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** JSON text as escaped HTML with its keys (.json-key), strings (.json-string), literals
 *  (.json-literal) and numbers (.json-number) in spans */
export const highlightJson = (src: string) =>
  escapeHtml(src).replace(
    /(&#34;(?:\\&#34;|\\[^&]|[^&\\]|&(?!#34;))*?&#34;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g,
    tokenMarkup,
  );

/** one match's span: a key (a string before a colon), a string, a literal or a number */
function tokenMarkup(
  _match: string,
  quoted: string | undefined,
  colon: string | undefined,
  literal: string | undefined,
  numeral: string,
) {
  if (quoted !== undefined && colon !== undefined) {
    return `<span class="json-key">${quoted}</span>${colon}`;
  }
  if (quoted !== undefined) {
    return `<span class="json-string">${quoted}</span>`;
  }
  if (literal !== undefined) {
    return `<span class="json-literal">${literal}</span>`;
  }
  return `<span class="json-number">${numeral}</span>`;
}
