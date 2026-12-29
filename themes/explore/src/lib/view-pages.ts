// A view with pages of its own, a list and one for each thing in it: every page is an entry of the
// browser's history, which also keeps how far it was scrolled when it was left.

/** the site's bar stays over the page's top */
const BAR = 84;

/** what an entry of the history keeps */
interface EntryState {
  viewScroll?: number;
}

/** a new entry for another page; the caller writes its address */
export function newPage() {
  const { history, scrollY } = window;
  history.replaceState({ ...history.state, viewScroll: scrollY }, "");
  history.pushState({ ...history.state, viewScroll: 0 }, "");
}

/** up to the start of the view, when the page is further down than that */
export function toTop() {
  const start = document.getElementById("center");
  const above = start ? start.getBoundingClientRect().top - BAR : 0;
  if (above < 0) {
    window.scrollBy({ top: above, behavior: "instant" });
  }
}

/** to where the page was left; it has to be drawn again */
export function scrollBack() {
  const { viewScroll }: EntryState = window.history.state ?? {};
  if (viewScroll !== undefined) {
    window.scrollTo({ top: viewScroll, behavior: "instant" });
  }
}

/** after Back or Forward: the same, once it is drawn */
export const toWhereItWas = () => requestAnimationFrame(scrollBack);

/** one page takes the place of another: both slide, the rest of the view stands still. What slides has
 *  the class view-page (styles/side-views.css). `change` shows the new one, `drawn` runs once it is there */
export function slideTo(direction: "forward" | "back", change: () => void, drawn?: () => void) {
  const show = async () => {
    change();
    await new Promise((resolve) => setTimeout(resolve)); // preact draws in a microtask
    drawn?.();
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !document.startViewTransition) {
    show();
    return;
  }

  const { dataset } = document.documentElement;
  dataset.viewSlide = direction;
  document.startViewTransition(show).finished.finally(() => {
    delete dataset.viewSlide;
  });
}
