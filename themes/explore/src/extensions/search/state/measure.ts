// Measuring text for the middle cut of long paths. CSS's own ellipsis ends wherever a letter stops
// fitting, so the gap after it differed per row and the "/" before the last two folders went with
// it. Instead the head is measured (canvas measures this font as the page lays it out) and cut
// after a whole letter, so every row joins as "…/last/two". `measured.width` and `measured.font`
// are what the palette last measured on screen.
let context: CanvasRenderingContext2D | null | undefined;
/** the path line's width and font last measured, and the cuts worked out for them */
export const measured = { width: 0, font: "", cuts: new Map<string, number>() };
/** the measuring canvas (made on first use; null without canvas) */
export const canvasContext = () => (context ??= document.createElement("canvas").getContext("2d"));
/** a text's width in the measuring canvas's font (0 before the canvas exists) */
export const textWidth = (text: string) => context?.measureText(text).width ?? 0;
/** where text[start, keepFrom) ends before "…" + text[keepFrom, end) so the whole line fits;
 *  -1 when it all fits */
export function cutAt(text: string, start: number, keepFrom: number, end: number) {
  const key = `${start},${keepFrom},${end},${text}`;
  let cutIndex = measured.cuts.get(key);
  if (cutIndex !== undefined) return cutIndex;
  cutIndex = -1;
  if (measured.width && context && textWidth(text.slice(start, end)) > measured.width) {
    // 2px for rounding (the box width is whole pixels) and kerning across the cut
    const room = measured.width - textWidth(text.slice(keepFrom, end)) - textWidth("…") - 2;
    let low = start;
    let high = keepFrom;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (textWidth(text.slice(start, middle)) <= room) low = middle;
      else high = middle - 1;
    }
    // never half of a surrogate pair
    const charCode = text.charCodeAt(low - 1);
    cutIndex = low > start && charCode >= 0xd800 && charCode < 0xdc00 ? low - 1 : low;
  }
  if (measured.cuts.size > 5000) measured.cuts.clear();
  measured.cuts.set(key, cutIndex);
  return cutIndex;
}
