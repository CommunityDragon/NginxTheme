// Small markup helpers for our own strings and for long names.
import type { JSX } from "preact";

/** props that render our own strings' markup (<code>, a link); it is ours, so it is trusted */
export const rawHtml = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });

/** the text with a break chance (<wbr>) after each match of the global `pattern` */
export const breakAfter = (text: string, pattern: RegExp) => {
  const out: (string | JSX.Element)[] = [];
  let start = 0;
  for (const match of text.matchAll(pattern)) {
    const end = (match.index || 0) + match[0].length;
    out.push(text.slice(start, end), <wbr />);
    start = end;
  }
  if (start < text.length) {
    out.push(text.slice(start));
  }
  return out;
};
