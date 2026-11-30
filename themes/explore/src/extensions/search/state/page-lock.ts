// The page under the palette stays still without a scroll bar jump; on iPhone Safari 26
// (overscanTop() > 0) html overflow stays normal so WebKit paints .search-palette__scrim past
// 100dvh behind the URL bar.
import { overscanTop } from "../../../core/scroll";

let saved: { o: string; g: string; y: number } | null = null;

/** lock the page while the palette is up, or (locked = false) put it back as it was */
export function lockPage(locked: boolean) {
  const root = document.documentElement;
  if (locked) {
    if (saved) return;
    saved = {
      o: root.style.overflow,
      g: root.style.scrollbarGutter,
      y: scrollY,
    };
    if (innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    if (!overscanTop()) root.style.overflow = "hidden";
  } else if (saved) {
    const previous = saved;
    saved = null;
    root.style.overflow = previous.o;
    root.style.scrollbarGutter = previous.g;
    if (Math.abs(scrollY - previous.y) > 1) scrollTo(0, previous.y);
  }
}
