// Measuring text for the middle cut of long paths. CSS's own ellipsis ends wherever a letter stops
// fitting, so the gap after it differed per row and the "/" before the last two folders went with it.
// Instead the head is measured (canvas measures this font as the page lays it out) and cut after a
// whole letter, so every row joins as "…/last/two". `cut.w` and `cut.font` are what the palette last
// measured on screen.
let cvx: CanvasRenderingContext2D | null | undefined;
export const cut = { w: 0, font: "", m: new Map<string, number>() };
/** the measuring canvas (made on first use; null without canvas) */
export const canvas = () =>
  (cvx ??= document.createElement("canvas").getContext("2d"));
export const tw = (s: string) => cvx?.measureText(s).width ?? 0;
/** where text[a, k) ends before "…" + text[k, b) so the whole line fits; -1 when it all fits */
export function cutAt(text: string, a: number, k: number, b: number) {
  const key = `${a},${k},${b},${text}`;
  let e = cut.m.get(key);
  if (e !== undefined) return e;
  e = -1;
  if (cut.w && cvx && tw(text.slice(a, b)) > cut.w) {
    // 2px for rounding (the box width is whole pixels) and kerning across the cut
    const room = cut.w - tw(text.slice(k, b)) - tw("…") - 2;
    let lo = a;
    let hi = k;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (tw(text.slice(a, mid)) <= room) lo = mid;
      else hi = mid - 1;
    }
    // never half of a surrogate pair
    const c = text.charCodeAt(lo - 1);
    e = lo > a && c >= 0xd800 && c < 0xdc00 ? lo - 1 : lo;
  }
  if (cut.m.size > 5000) cut.m.clear();
  cut.m.set(key, e);
  return e;
}
