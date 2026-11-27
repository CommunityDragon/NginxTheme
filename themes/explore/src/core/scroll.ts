// Page scroll helpers. The window always scrolls natively (including iPhone Safari 26 html.edge).
const h = document.documentElement;

/** Top overscan above the viewport on iPhone Safari 26 (html.edge, main.css), in px; 0 elsewhere. */
export const over = () =>
  parseFloat(getComputedStyle(h).getPropertyValue("--over")) || 0;

/** The page's scroller (window). */
export const scroller = (): HTMLElement | Window => window;

/** How far the page has scrolled. */
export const sy = () => scrollY;

/** Runs f on every page scroll. */
export const onScroll = (f: () => void) => {
  addEventListener("scroll", f, { passive: true });
};
