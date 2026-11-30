// JSON text to highlighted markup: keys, strings, booleans and numbers each in a span the tool
// views' sheet colours (styles/tool-views.css).

// lib/html.ts's escapeHtml, plus '; the patterns below match the escaped quote
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** JSON text as escaped HTML with its keys (.json-key), strings (.json-string), literals
 *  (.json-literal) and numbers (.json-number) in spans */
export const highlightJson = (src: string) =>
  escapeHtml(src).replace(
    /(&#34;(?:\\&#34;|\\[^&]|[^&\\]|&(?!#34;))*?&#34;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g,
    (_match, quoted, colon, literal, numeral) =>
      quoted
        ? colon
          ? `<span class="json-key">${quoted}</span>${colon}`
          : `<span class="json-string">${quoted}</span>`
        : literal
          ? `<span class="json-literal">${literal}</span>`
          : `<span class="json-number">${numeral}</span>`,
  );
