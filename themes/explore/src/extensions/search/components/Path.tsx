import type { ComponentChildren } from "preact";
import { cutAt } from "../state/measure.ts";
import type { Span } from "../types.ts";

/** text[a, b) with the [s, e, s, e, ...] ranges (path coordinates) wrapped in <mark> */
export function marked(text: string, a: number, b: number, r: number[]) {
  const out: ComponentChildren[] = [];
  const rs: [number, number][] = [];
  for (let i = 0; i < r.length; i += 2) {
    const s = Math.max(r[i], a);
    const e = Math.min(r[i + 1], b);
    if (s < e) rs.push([s, e]);
  }
  rs.sort((x, y) => x[0] - y[0]);
  let at = a;
  for (const [s, e] of rs) {
    if (e <= at) continue;
    const s2 = Math.max(s, at);
    if (s2 > at) out.push(text.slice(at, s2));
    out.push(<mark>{text.slice(s2, e)}</mark>);
    at = e;
  }
  if (at < b) out.push(text.slice(at, b));
  return out;
}

/** a row's file name, highlights marked */
export const nameOf = (n: string | Span) =>
  typeof n === "string" ? n : marked(n.text, n.a, n.b, n.r);

/** a row's folder line */
export const subOf = (s: string | Span) =>
  typeof s === "string" ? s : trail(s);

/** a folder path text[a, b): when it is too long the middle gives way, the last two folders stay */
export function trail({ text, a, b, r }: Span) {
  let k = text.lastIndexOf("/", b - 1);
  if (k > a) k = text.lastIndexOf("/", k - 1);
  if (k <= a) return <span class="cds-bt">{marked(text, a, b, r)}</span>;
  const e = cutAt(text, a, k, b);
  // not measured yet (no canvas, or the first frame): CSS cuts it, close enough
  // (.cds-bt does not shrink there: a weighted flex-shrink still clipped both ends in Safari)
  if (e < 0 || e >= k)
    return [
      <span class="cds-bh">{marked(text, a, k, r)}</span>,
      <span class="cds-bt">{marked(text, k, b, r)}</span>,
    ];
  return [
    <span class="cds-bh cut">
      {marked(text, a, e, r)}
      {/* a screen reader still reads the whole path */}
      <span class="cds-sr">{text.slice(e, k)}</span>
      <span aria-hidden="true">…</span>
    </span>,
    <span class="cds-bt cut">{marked(text, k, b, r)}</span>,
  ];
}
