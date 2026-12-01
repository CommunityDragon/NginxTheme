// Highlighted text for the result rows: the matched ranges in <mark>, and a folder path cut in the
// middle when it is too long (./measure.ts works out where).
import type { ComponentChildren } from "preact";
import { cutAt } from "./measure";
import type { Span } from "./types";

/** text[start, end), its parts inside the [from, to, ...] ranges (path coordinates) in <mark> */
export function marked({ text, start, end, ranges }: Span) {
  const parts: ComponentChildren[] = [];
  let position = start;
  for (const [from, to] of clippedRanges({ text, start, end, ranges })) {
    if (to <= position) {
      continue;
    }
    const markStart = Math.max(from, position);
    if (markStart > position) {
      parts.push(text.slice(position, markStart));
    }
    parts.push(<mark>{text.slice(markStart, to)}</mark>);
    position = to;
  }
  if (position < end) {
    parts.push(text.slice(position, end));
  }
  return parts;
}

/** the ranges inside [start, end), clipped to it and in order */
function clippedRanges({ start, end, ranges }: Span) {
  const clipped: [number, number][] = [];
  for (let i = 0; i < ranges.length; i += 2) {
    const from = Math.max(ranges[i], start);
    const to = Math.min(ranges[i + 1], end);
    if (from < to) {
      clipped.push([from, to]);
    }
  }
  clipped.sort((a, b) => a[0] - b[0]);
  return clipped;
}

/** a row's file name, highlights marked */
export const nameOf = (name: string | Span) => (typeof name === "string" ? name : marked(name));

/** a row's folder line */
export const subOf = (folder: string | Span) =>
  typeof folder === "string" ? folder : trail(folder);

/** a folder path text[start, end): when it is too long the middle gives way, the last two
 *  folders stay */
export function trail({ text, start, end, ranges }: Span) {
  let tailStart = text.lastIndexOf("/", end - 1);
  if (tailStart > start) {
    tailStart = text.lastIndexOf("/", tailStart - 1);
  }
  if (tailStart <= start) {
    return <span class="search-result__folder-tail">{marked({ text, start, end, ranges })}</span>;
  }

  const head = { text, start, end: tailStart, ranges };
  const tail = { text, start: tailStart, end, ranges };
  const cutIndex = cutAt({ text, start, keepFrom: tailStart, end });

  // not measured yet (no canvas, or the first frame): CSS cuts it, close enough
  // (the tail does not shrink there: a weighted flex-shrink still clipped both ends in Safari)
  const isUncut = cutIndex < 0 || cutIndex >= tailStart;
  if (isUncut) {
    return [
      <span class="search-result__folder-head">{marked(head)}</span>,
      <span class="search-result__folder-tail">{marked(tail)}</span>,
    ];
  }

  return [
    <span class="search-result__folder-head is-cut">
      {marked({ ...head, end: cutIndex })}
      {/* a screen reader still reads the whole path */}
      <span class="search-visually-hidden">{text.slice(cutIndex, tailStart)}</span>
      <span aria-hidden="true">…</span>
    </span>,
    <span class="search-result__folder-tail is-cut">{marked(tail)}</span>,
  ];
}
