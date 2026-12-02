// The nav bar's state classes: blur once scrolled, solid (page text colour) once the page sheet
// reaches it, ms (mini search) once the hero search is behind it. The sheet's top edge is #page +
// its --st offset. trackNav() (main.ts) keeps them in step with scrolls, resizes and the edges.

import { onScroll, scrollTop } from "../lib/scroll";
import { $, CD, doc, hasClass, rectOf } from "./dom";

/** the nav bar; always in the shell */
export const nav = $("nav") as HTMLElement;
/** the page sheet (#page) */
export const page = $("page");
/** the hero search button */
export const heroSearch = $("heroQ")?.parentElement;
/** on 404 the footer: there is no sheet (#page is hidden), so it is the first to reach the bar */
export const footer = CD.pageType === "nf" ? doc.querySelector("footer.site-footer") : null;

/** the sheet's --st offset (theme dependent) */
export const sheetOffset = () =>
  parseFloat(getComputedStyle(page as HTMLElement).getPropertyValue("--st")) || 0;

/** sets the nav's classes from where things are now. Scroll events already come at most once a
 *  frame, so no rAF throttle */
export const navState = () => {
  const bar = nav.offsetHeight;
  const classes = nav.classList;
  const menuOpen = hasClass("is-phone-menu-open"); // the phone menu (navmenu extension) is open
  const solid = !page || menuOpen || rectOf(page).top + sheetOffset() <= bar / 2;
  const searchRect = heroSearch && rectOf(heroSearch);
  classes.toggle("is-blurred", scrollTop() > 0 || menuOpen);
  classes.toggle("is-solid", solid);
  classes.toggle("has-mini-search", searchRect?.height ? searchRect.bottom <= bar : solid);
  // is-over-footer: the footer is under the bar, which then drops its white-on-art colours
  // (main.css)
  if (footer) {
    classes.toggle("is-over-footer", rectOf(footer).top <= bar);
  }
};

navState();
onScroll(navState);

// ...and whenever the page moves under the bar without a scroll of its own: the hero grows and
// shrinks while the extensions build (Safari has no scroll anchoring to hide it). Each edge
// navState measures is an IntersectionObserver edge, so crossing it calls navState: the hero
// search's bottom at the bar (has-mini-search), the hero's bottom where the sheet below it (#page,
// --st) reaches half the bar (is-solid), and on 404 the end of <main> where the footer reaches the
// bar (is-over-footer).
let observers: IntersectionObserver[] = [];

/** (re)sets the edge observers; again when the bar, the layout or the theme (--st) changes */
export const watchEdges = () => {
  for (const observer of observers) {
    observer.disconnect();
  }
  observers = [];

  const barHeight = nav.offsetHeight;
  // navState whenever el's bottom passes y px from the top of the screen, either way
  const watchEdge = (element: Element | null | undefined, y: number) => {
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(navState, {
      rootMargin: `${-y}px 0px 0px`,
    });
    observer.observe(element);
    observers.push(observer);
  };

  watchEdge(heroSearch, barHeight);
  const hero = $("hero");
  if (page && hero && !footer) {
    watchEdge(hero, barHeight / 2 - sheetOffset() - (rectOf(page).top - rectOf(hero).bottom));
  }
  const main = $("main");
  if (footer && main) {
    watchEdge(main, barHeight - (rectOf(footer).top - rectOf(main).bottom));
  }
};

/** keeps the nav's classes in step: the edges now, both again on every resize */
export const trackNav = () => {
  watchEdges();
  addEventListener(
    "resize",
    () => {
      navState();
      watchEdges();
    },
    { passive: true },
  );
};
