// Reading the source for i18n-check.ts: its files, and the strings and call arguments in them.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return /^(i18n|bench|node_modules)$/.test(f) ? [] : walk(p);
    return /\.(ts|tsx|html|svg|mjs)$/.test(f) ? [p] : [];
  });

export const unq = (s: string) => s.replace(/\\(.)/g, "$1");
export const ent = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
/** split a call's argument list at top-level commas, from just after "(" */
export const callArgs = (s: string, i: number) => {
  const a: string[] = [];
  let depth = 0;
  let q = "";
  let cur = "";
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === "\\") cur += s[++i];
      else if (c === q) q = "";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (!depth) break;
      depth--;
    } else if (c === "," && !depth) {
      a.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur.trim()) a.push(cur.trim());
  return a;
};
export const str = (a: string | undefined) => {
  const m = a && /^(["'])((?:\\.|(?!\1).)*)\1$/s.exec(a);
  return m ? unq(m[2]) : a && /^`[^`$]*`$/.test(a) ? a.slice(1, -1) : null;
};
