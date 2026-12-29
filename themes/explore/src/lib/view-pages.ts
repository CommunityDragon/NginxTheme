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

/** after Back or Forward: to where the page was left, once it is drawn again */
export function toWhereItWas() {
  const { viewScroll }: EntryState = window.history.state ?? {};
  if (viewScroll !== undefined) {
    requestAnimationFrame(() => window.scrollTo({ top: viewScroll, behavior: "instant" }));
  }
}
