// portraits load well ahead of the scroll and fade in over their placeholder once decoded: native
// lazy loading starts late on iPhone (and only once content-visibility lays a tile out), so a
// fast fling met empty tiles. The tiles are watched, not the images: a skipped tile's image has
// no layout to intersect. Root: the picker where it scrolls itself (desktop), else the page's
// scroller (#sc on iPhone Safari 26, whose clip would cut the margin short), else the viewport.
import { scroller } from "../../../core/scroll";

/** loads the portraits of the grid's tiles (a[data-src]) as they near the screen; returns the
 * cleanup */
export function watchPortraits(g: HTMLElement) {
  const sc = scroller();
  const load = (a: Element) => {
    const im = a.querySelector("img");
    const u = (a as HTMLElement).dataset.src;
    if (!im || !u || im.src) return;
    im.src = u;
    im.decode().then(
      () => im.classList.add("is-loaded"),
      () => {},
    );
  };
  const root =
    getComputedStyle(g).overflowY !== "visible" ? g : sc instanceof HTMLElement ? sc : null;
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          io.unobserve(e.target);
          load(e.target);
        }
    },
    { root, rootMargin: "1500px 0px" },
  );
  for (const a of g.querySelectorAll<HTMLElement>("a[data-src]"))
    if (!a.querySelector("img[src]")) io.observe(a);
  // a fling outruns that margin where the network is slow (an iPhone on the move): the first
  // scroll with the picker on screen asks for the rest at once
  const on = root || window;
  const all = () => {
    const r = g.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    on.removeEventListener("scroll", all);
    io.disconnect();
    for (const a of g.querySelectorAll("a[data-src]")) load(a);
  };
  on.addEventListener("scroll", all, { passive: true });
  return () => {
    io.disconnect();
    on.removeEventListener("scroll", all);
  };
}
