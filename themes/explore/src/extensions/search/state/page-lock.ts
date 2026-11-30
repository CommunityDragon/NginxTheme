// The page under the palette stays still without a scroll bar jump; on iPhone Safari 26
// (over() > 0) html overflow stays normal so WebKit paints .search-palette__scrim past 100dvh
// behind the URL bar.
import { overscanTop } from "../../../core/scroll";

let saved: { o: string; g: string; y: number } | null = null;

/** lock the page while the palette is up, or (on = false) put it back as it was */
export function lockPage(on: boolean) {
  const de = document.documentElement;
  if (on) {
    if (saved) return;
    saved = {
      o: de.style.overflow,
      g: de.style.scrollbarGutter,
      y: scrollY,
    };
    if (innerWidth > de.clientWidth) de.style.scrollbarGutter = "stable";
    if (!overscanTop()) de.style.overflow = "hidden";
  } else if (saved) {
    const s = saved;
    saved = null;
    de.style.overflow = s.o;
    de.style.scrollbarGutter = s.g;
    if (Math.abs(scrollY - s.y) > 1) scrollTo(0, s.y);
  }
}
