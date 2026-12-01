// Reading the source for i18n-check.ts: its files, and the strings and call arguments in them.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** every source file under `dir` (.ts, .tsx, .html, .svg, .mjs), minus i18n/, bench/ and
 *  node_modules/ */
export const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return /^(i18n|bench|node_modules)$/.test(name) ? [] : walk(path);
    }
    return /\.(ts|tsx|html|svg|mjs)$/.test(name) ? [path] : [];
  });

/** a string literal's text with its backslash escapes undone */
export const unescapeText = (text: string) => text.replace(/\\(.)/g, "$1");
/** HTML text with its character entities decoded */
export const decodeEntities = (html: string) =>
  html
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
/** split a call's argument list at top-level commas, from just after "(" */
export const callArguments = (source: string, start: number) => {
  const args: string[] = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      current += char;
      if (char === "\\") {
        current += source[++i];
      } else if (char === quote) {
        quote = "";
      }
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if ("([{".includes(char)) {
      depth++;
    } else if (")]}".includes(char)) {
      if (!depth) {
        break;
      }
      depth--;
    } else if (char === "," && !depth) {
      args.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) {
    args.push(current.trim());
  }
  return args;
};
/** the text of a string-literal argument ('…', "…" or a `…` without ${}), else null */
export const literalText = (argument: string | undefined) => {
  const match = argument && /^(["'])((?:\\.|(?!\1).)*)\1$/s.exec(argument);
  if (match) {
    return unescapeText(match[2]);
  }
  const isPlainTemplate = argument !== undefined && /^`[^`$]*`$/.test(argument);
  return isPlainTemplate ? argument.slice(1, -1) : null;
};
