// Page scroll helpers. The window always scrolls natively (including iPhone Safari 26 html.edge).
const html = document.documentElement;

/** Top overscan above the viewport on iPhone Safari 26 (html.edge, main.css), px; 0 elsewhere. */
export const overscanTop = () => parseFloat(getComputedStyle(html).getPropertyValue("--over")) || 0;

/** The page's scroller (window). */
export const scroller = (): HTMLElement | Window => window;

/** How far the page has scrolled. */
export const scrollTop = () => scrollY;

/** Runs the callback on every page scroll. */
export const onScroll = (callback: () => void) => {
  addEventListener("scroll", callback, { passive: true });
};
