// The page under something that covers it (a sheet, the search) stays still without a scroll bar jump; on
// iPhone Safari 26 (overscanTop() > 0) html overflow stays normal so WebKit paints a scrim past 100dvh behind
// the URL bar.
import { overscanTop } from "./scroll";

/** what covers the page now: the search can open over a sheet */
const covers = new Set<object>();
let saved: { overflow: string; scrollbarGutter: string; scrollY: number } | null = null;

/** locks the page while `cover` is up; or (isLocked = false) puts it back as it was once nothing covers it */
export function lockPage(cover: object, isLocked: boolean) {
  const root = document.documentElement;
  if (isLocked) {
    covers.add(cover);
  } else {
    covers.delete(cover);
  }

  if (covers.size > 0 && !saved) {
    saved = {
      overflow: root.style.overflow,
      scrollbarGutter: root.style.scrollbarGutter,
      scrollY,
    };
    if (innerWidth > root.clientWidth) {
      root.style.scrollbarGutter = "stable";
    }
    if (!overscanTop()) {
      root.style.overflow = "hidden";
    }
  } else if (covers.size === 0 && saved) {
    const previous = saved;
    saved = null;
    root.style.overflow = previous.overflow;
    root.style.scrollbarGutter = previous.scrollbarGutter;
    if (Math.abs(scrollY - previous.scrollY) > 1) {
      scrollTo(0, previous.scrollY);
    }
  }
}
