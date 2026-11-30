import { $, br, CD, d, has } from "./dom";
import { onScroll, sy } from "./scroll";

// ---- nav: blur once scrolled, solid (page text colour) once the page sheet reaches it, ms (mini
// search) once the hero search is behind it. The sheet's top edge is #page + its --st offset. ----
export const nav = $("nav") as HTMLElement; // always in the shell
export const page = $("page");
export const hs = $("heroQ")?.parentElement; // the hero search button
// 404: no sheet (#page is hidden), the footer is the first thing to reach the bar
export const ft = CD.pageType === "nf" ? d.querySelector("footer.site") : null;
// the sheet's --st offset (theme dependent)
export const st = () =>
  parseFloat(getComputedStyle(page as HTMLElement).getPropertyValue("--st")) || 0;
// scroll events already come at most once a frame, so no rAF throttle
export const navState = () => {
  const bar = nav.offsetHeight;
  const c = nav.classList;
  const mo = has("mo"); // the phone menu (navmenu extension) is open
  const solid = !page || mo || br(page).top + st() <= bar / 2;
  const sr = hs && br(hs);
  c.toggle("blur", sy() > 0 || mo);
  c.toggle("solid", solid);
  c.toggle("ms", sr?.height ? sr.bottom <= bar : solid);
  // ovf: the footer is under the bar, which then drops its white-on-art colours (main.css)
  if (ft) c.toggle("ovf", br(ft).top <= bar);
};
navState();
onScroll(navState);

// ...and whenever the page moves under the bar without a scroll of its own: the hero grows and
// shrinks while the extensions build (Safari has no scroll anchoring to hide it). Each edge navState
// measures is an IntersectionObserver edge, so crossing it calls navState: the hero search's bottom
// at the bar (ms), the hero's bottom where the sheet below it (#page, --st) reaches half the bar
// (solid), and on 404 the end of <main> where the footer reaches the bar (ovf).
// Set again when the bar, the layout or the theme (--st) changes.
let ios: IntersectionObserver[] = [];
export const watch = () => {
  for (const o of ios) o.disconnect();
  ios = [];
  const h = nav.offsetHeight;
  // navState whenever el's bottom passes y px from the top of the screen, either way
  const edge = (el: Element | null | undefined, y: number) => {
    if (!el) return;
    const o = new IntersectionObserver(navState, {
      rootMargin: `${-y}px 0px 0px`,
    });
    o.observe(el);
    ios.push(o);
  };
  edge(hs, h);
  const hero = $("hero");
  if (page && hero && !ft) edge(hero, h / 2 - st() - (br(page).top - br(hero).bottom));
  const m = $("main");
  if (ft && m) edge(m, h - (br(ft).top - br(m).bottom));
};

export const trackNav = () => {
  watch();
  addEventListener(
    "resize",
    () => {
      navState();
      watch();
    },
    { passive: true },
  );
};
