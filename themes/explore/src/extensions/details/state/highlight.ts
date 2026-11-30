// A preview's text as markup: possibly truncated JSON highlighted, or plain text escaped.

const escapeHtml = (raw: string) =>
  raw.replace(/[&<>]/g, (char) => (char === "&" ? "&amp;" : char === "<" ? "&lt;" : "&gt;"));

/**
 * Pretty-prints and highlights possibly truncated JSON, one character at a time (no JSON.parse,
 * so a cut-off file still shows), stopping after `max` lines. Classes: k key, s string, n number,
 * b true/false/null.
 */
export function json(src: string, max = 60): string {
  let out = "";
  let indent = 0;
  let lines = 0;
  let i = 0;
  const length = src.length;
  const isSpace = (char: string) => char === " " || char === "\n" || char === "\r" || char === "\t";
  const newLine = () => {
    out += `\n${"  ".repeat(indent)}`;
    lines++;
  };
  while (i < length && lines < max) {
    const char = src[i];
    if (char === '"') {
      let j = i + 1;
      while (j < length && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      const quoted = src.slice(i, j + 1);
      i = j + 1;
      let k = i;
      while (k < length && isSpace(src[k])) k++;
      out += `<span class=${src[k] === ":" ? "json-key" : "json-string"}>${escapeHtml(quoted)}</span>`;
    } else if (char === "{" || char === "[") {
      let k = i + 1;
      while (k < length && isSpace(src[k])) k++;
      if (src[k] === (char === "{" ? "}" : "]")) {
        out += char + src[k];
        i = k + 1;
      } else {
        out += char;
        indent++;
        i++;
        newLine();
      }
    } else if (char === "}" || char === "]") {
      indent = Math.max(0, indent - 1);
      newLine();
      out += char;
      i++;
    } else if (char === ",") {
      out += ",";
      i++;
      newLine();
    } else if (char === ":") {
      out += ": ";
      i++;
    } else if (isSpace(char)) i++;
    else {
      let j = i;
      while (j < length && !/[\s,\]}:]/.test(src[j])) j++;
      const word = src.slice(i, j || i + 1);
      i = Math.max(j, i + 1);
      out += /^(true|false|null)$/.test(word)
        ? `<span class=json-literal>${word}</span>`
        : /^-?\d/.test(word)
          ? `<span class=json-number>${escapeHtml(word)}</span>`
          : escapeHtml(word);
    }
  }
  return out;
}

/** first `max` lines of plain text, escaped */
export const text = (source: string, max = 60) => escapeHtml(source.split("\n", max).join("\n"));
