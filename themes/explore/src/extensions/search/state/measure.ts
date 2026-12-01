// Measuring text for the middle cut of long paths. CSS's own ellipsis ends wherever a letter stops
// fitting, so the gap after it differed per row and the "/" before the last two folders went with
// it. Instead the head is measured (canvas measures this font as the page lays it out) and cut
// after a whole letter, so every row joins as "…/last/two". The path line's width and font are
// what the palette last measured on screen (./use-cut.ts measures them).
let context: CanvasRenderingContext2D | null | undefined;
/** the path line's width and font last measured, and the cuts worked out for them */
const measured = { width: 0, font: "", cuts: new Map<string, number>() };

/** room kept free for rounding (the box width is whole pixels) and kerning across the cut, in px */
const CUT_SLACK_PX = 2;
/** cuts remembered before they are all dropped */
const MAX_CACHED_CUTS = 5000;
/** the first high surrogate: a cut never ends between one and the low one after it */
const HIGH_SURROGATE_FIRST = 0xd800;
/** the first low surrogate (high surrogates are the code units below it) */
const LOW_SURROGATE_FIRST = 0xdc00;

/** the measuring canvas (made on first use; null without canvas) */
export const canvasContext = () => (context ??= document.createElement("canvas").getContext("2d"));
/** a text's width in the measuring canvas's font (0 before the canvas exists) */
export const textWidth = (text: string) => context?.measureText(text).width ?? 0;

/** the path line was last measured at this width and in this font */
export function isMeasuredFor(width: number, font: string) {
  return width === measured.width && font === measured.font;
}

/** the path line's width last measured */
export function measuredWidth() {
  return measured.width;
}

/** the path line now has this width and font: the canvas measures in that font, and the cuts are
 *  worked out again */
export function measureFor(width: number, font: string) {
  // no canvas (cutAt checks): rows keep the plain CSS ellipsis
  const canvas = canvasContext();
  if (canvas) {
    canvas.font = font;
  }
  measured.width = width;
  measured.font = font;
  measured.cuts.clear();
}

/** the web font arrived: the next measuring starts afresh */
export function forgetFont() {
  measured.font = "";
}

/** a path cut in the middle: text[start, keepFrom) gives way before text[keepFrom, end) */
export interface Cut {
  text: string;
  start: number;
  keepFrom: number;
  end: number;
}

/** where text[start, keepFrom) ends before "…" + text[keepFrom, end) so the whole line fits;
 *  -1 when it all fits */
export function cutAt(cut: Cut) {
  const key = `${cut.start},${cut.keepFrom},${cut.end},${cut.text}`;
  const known = measured.cuts.get(key);
  if (known !== undefined) {
    return known;
  }
  const cutIndex = isTooLong(cut) ? fittingEnd(cut) : -1;
  if (measured.cuts.size > MAX_CACHED_CUTS) {
    measured.cuts.clear();
  }
  measured.cuts.set(key, cutIndex);
  return cutIndex;
}

/** the whole line is wider than the path line (never before it is measured, or without canvas) */
function isTooLong({ text, start, end }: Cut) {
  const isMeasured = measured.width > 0 && context != null;
  return isMeasured && textWidth(text.slice(start, end)) > measured.width;
}

/** the end of the longest head that fits before "…" and the tail, after a whole letter */
function fittingEnd({ text, start, keepFrom, end }: Cut) {
  const tailWidth = textWidth(text.slice(keepFrom, end));
  const room = measured.width - tailWidth - textWidth("…") - CUT_SLACK_PX;
  let low = start;
  let high = keepFrom;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (textWidth(text.slice(start, middle)) <= room) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  // never half of a surrogate pair
  const charCode = text.charCodeAt(low - 1);
  const isHighSurrogate = charCode >= HIGH_SURROGATE_FIRST && charCode < LOW_SURROGATE_FIRST;
  return low > start && isHighSurrogate ? low - 1 : low;
}
