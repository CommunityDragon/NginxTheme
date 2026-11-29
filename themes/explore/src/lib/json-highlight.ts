// JSON text to highlighted markup: keys, strings, booleans and numbers each in a span the tool
// views' sheet colours (styles/tool-views.css).

// lib/html.ts's esc, plus '; the patterns below match the escaped quote
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const highlightJson = (src: string) =>
  esc(src).replace(
    /(&#34;(?:\\&#34;|\\[^&]|[^&\\]|&(?!#34;))*?&#34;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g,
    (_m, s, colon, b, n) =>
      s
        ? colon
          ? `<span class="k">${s}</span>${colon}`
          : `<span class="s">${s}</span>`
        : b
          ? `<span class="b">${b}</span>`
          : `<span class="n">${n}</span>`,
  );
