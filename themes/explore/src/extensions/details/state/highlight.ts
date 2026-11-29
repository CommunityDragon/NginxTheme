// A preview's text as markup: possibly truncated JSON highlighted, or plain text escaped.

const escH = (s: string) =>
  s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));

/**
 * Pretty-prints and highlights possibly truncated JSON, one character at a time (no JSON.parse,
 * so a cut-off file still shows), stopping after `max` lines. Classes: k key, s string, n number,
 * b true/false/null.
 */
export function json(src: string, max = 60): string {
  let o = "";
  let ind = 0;
  let lines = 0;
  let i = 0;
  const n = src.length;
  const ws = (c: string) => c === " " || c === "\n" || c === "\r" || c === "\t";
  const nl = () => {
    o += `\n${"  ".repeat(ind)}`;
    lines++;
  };
  while (i < n && lines < max) {
    const c = src[i];
    if (c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      const s = src.slice(i, j + 1);
      i = j + 1;
      let k = i;
      while (k < n && ws(src[k])) k++;
      o += `<span class=${src[k] === ":" ? "k" : "s"}>${escH(s)}</span>`;
    } else if (c === "{" || c === "[") {
      let k = i + 1;
      while (k < n && ws(src[k])) k++;
      if (src[k] === (c === "{" ? "}" : "]")) {
        o += c + src[k];
        i = k + 1;
      } else {
        o += c;
        ind++;
        i++;
        nl();
      }
    } else if (c === "}" || c === "]") {
      ind = Math.max(0, ind - 1);
      nl();
      o += c;
      i++;
    } else if (c === ",") {
      o += ",";
      i++;
      nl();
    } else if (c === ":") {
      o += ": ";
      i++;
    } else if (ws(c)) i++;
    else {
      let j = i;
      while (j < n && !/[\s,\]}:]/.test(src[j])) j++;
      const w = src.slice(i, j || i + 1);
      i = Math.max(j, i + 1);
      o += /^(true|false|null)$/.test(w)
        ? `<span class=b>${w}</span>`
        : /^-?\d/.test(w)
          ? `<span class=n>${escH(w)}</span>`
          : escH(w);
    }
  }
  return o;
}

/** first `max` lines of plain text, escaped */
export const text = (s: string, max = 60) => escH(s.split("\n", max).join("\n"));
