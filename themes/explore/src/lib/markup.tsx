import type { JSX } from "preact";

/** our own strings' markup (<code>, a link), so it is trusted */
export const raw = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } });

/** s with a break chance (<wbr>) after each match of the global `re` */
export const brk = (s: string, re: RegExp) => {
  const out: (string | JSX.Element)[] = [];
  let i = 0;
  for (const m of s.matchAll(re)) {
    const j = (m.index || 0) + m[0].length;
    out.push(s.slice(i, j), <wbr />);
    i = j;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
};
