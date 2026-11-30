// JSON text to highlighted markup: keys, strings, booleans and numbers each in a span the tool
// views' sheet colours (styles/tool-views.css).

// lib/html.ts's escapeHtml, plus '; the patterns below match the escaped quote
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** JSON text as escaped HTML with its keys (.k), strings (.s), literals (.b) and numbers (.n) in
 *  spans */
export const highlightJson = (src: string) =>
  escapeHtml(src).replace(
    /(&#34;(?:\\&#34;|\\[^&]|[^&\\]|&(?!#34;))*?&#34;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g,
    (_match, quoted, colon, literal, numeral) =>
      quoted
        ? colon
          ? `<span class="k">${quoted}</span>${colon}`
          : `<span class="s">${quoted}</span>`
        : literal
          ? `<span class="b">${literal}</span>`
          : `<span class="n">${numeral}</span>`,
  );
