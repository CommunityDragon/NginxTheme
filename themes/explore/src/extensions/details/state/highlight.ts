// A preview's text as markup: possibly truncated JSON highlighted, or plain text escaped.

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const escapeHtml = (raw: string) => raw.replace(/[&<>]/g, (char) => HTML_ESCAPES[char]);

/** where a word (a number, true/false/null, or anything unquoted) ends */
const WORD_END = /[\s,\]}:]/;
const LITERAL = /^(true|false|null)$/;
const NUMBER_START = /^-?\d/;

/** the highlighter's place in the source, and the markup so far */
interface Cursor {
  src: string;
  /** the next character's index */
  at: number;
  out: string;
  indent: number;
  lines: number;
}

/**
 * Pretty-prints and highlights possibly truncated JSON, one character at a time (no JSON.parse,
 * so a cut-off file still shows), stopping after `max` lines. Classes: json-key, json-string,
 * json-number, json-literal (true/false/null).
 */
export function json(src: string, max = 60): string {
  const cursor: Cursor = { src, at: 0, out: "", indent: 0, lines: 0 };
  while (cursor.at < src.length && cursor.lines < max) {
    takeToken(cursor);
  }
  return cursor.out;
}

/** the token at the cursor, as markup */
function takeToken(cursor: Cursor) {
  const char = cursor.src[cursor.at];
  if (char === '"') {
    takeString(cursor);
  } else if (char === "{" || char === "[") {
    openBracket(cursor, char);
  } else if (char === "}" || char === "]") {
    closeBracket(cursor, char);
  } else if (char === ",") {
    cursor.out += ",";
    cursor.at += 1;
    newLine(cursor);
  } else if (char === ":") {
    cursor.out += ": ";
    cursor.at += 1;
  } else if (isSpace(char)) {
    cursor.at += 1;
  } else {
    takeWord(cursor);
  }
}

/** a quoted string (to its closing quote, or the end): a key when a colon follows it */
function takeString(cursor: Cursor) {
  const { src, at: start } = cursor;
  let end = start + 1;
  while (end < src.length && src[end] !== '"') {
    end += src[end] === "\\" ? 2 : 1;
  }
  const quoted = src.slice(start, end + 1);
  cursor.at = end + 1;
  const className = src[skipSpaces(src, cursor.at)] === ":" ? "json-key" : "json-string";
  cursor.out += `<span class=${className}>${escapeHtml(quoted)}</span>`;
}

/** an empty object or array stays on one line; any other opens an indented line */
function openBracket(cursor: Cursor, char: string) {
  const next = skipSpaces(cursor.src, cursor.at + 1);
  const closing = char === "{" ? "}" : "]";
  if (cursor.src[next] === closing) {
    cursor.out += char + closing;
    cursor.at = next + 1;
  } else {
    cursor.out += char;
    cursor.indent += 1;
    cursor.at += 1;
    newLine(cursor);
  }
}

/** a closing bracket goes on a line of its own, one level out */
function closeBracket(cursor: Cursor, char: string) {
  cursor.indent = Math.max(0, cursor.indent - 1);
  newLine(cursor);
  cursor.out += char;
  cursor.at += 1;
}

/** a number, true/false/null, or whatever else runs up to the next delimiter */
function takeWord(cursor: Cursor) {
  const { src, at: start } = cursor;
  let end = start;
  while (end < src.length && !WORD_END.test(src[end])) {
    end += 1;
  }
  const word = src.slice(start, end || start + 1);
  cursor.at = Math.max(end, start + 1);
  cursor.out += wordMarkup(word);
}

function wordMarkup(word: string) {
  if (LITERAL.test(word)) {
    return `<span class=json-literal>${word}</span>`;
  }
  if (NUMBER_START.test(word)) {
    return `<span class=json-number>${escapeHtml(word)}</span>`;
  }
  return escapeHtml(word);
}

function newLine(cursor: Cursor) {
  cursor.out += `\n${"  ".repeat(cursor.indent)}`;
  cursor.lines += 1;
}

/** the index of the first character at or after `from` that is no space */
function skipSpaces(src: string, from: number) {
  let index = from;
  while (index < src.length && isSpace(src[index])) {
    index += 1;
  }
  return index;
}

function isSpace(char: string) {
  return char === " " || char === "\n" || char === "\r" || char === "\t";
}

/** first `max` lines of plain text, escaped */
export const text = (source: string, max = 60) => escapeHtml(source.split("\n", max).join("\n"));
