// A view with pages of its own, a list and one for each thing in it: every page is an entry of the
// browser's history, which also keeps how far it was scrolled when it was left.

/** the site's bar stays over the page's top */
const SITE_BAR = 60;
/** where a view starts under it */
const BAR = SITE_BAR + 24;

/** what an entry of the history keeps */
interface EntryState {
  viewScroll?: number;
  /** how many pages of the view are before it */
  viewDepth?: number;
}

const entryNow = (): EntryState => window.history.state ?? {};

/** how many pages of the view the visitor has opened before this one, to tell Back from Forward */
export const pageDepth = () => entryNow().viewDepth ?? 0;

/** a new entry for another page; the caller writes its address */
export function newPage() {
  const { history, scrollY } = window;
  const viewDepth = pageDepth() + 1;
  history.replaceState({ ...history.state, viewScroll: scrollY }, "");
  history.pushState({ ...history.state, viewScroll: 0, viewDepth }, "");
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
  const { viewScroll } = entryNow();
  if (viewScroll !== undefined) {
    window.scrollTo({ top: viewScroll, behavior: "instant" });
  }
}

/** after Back or Forward: the same, once it is drawn */
export const toWhereItWas = () => requestAnimationFrame(scrollBack);

/** how far the page's top is below the window's */
const pageTop = () => document.querySelector(".view-page")?.getBoundingClientRect().top ?? BAR;

/** preact draws in a microtask */
const isDrawn = () => new Promise((resolve) => setTimeout(resolve));

let running: ViewTransition | undefined;

/** one page takes the place of another: both slide, the rest of the view stands still. What slides has
 *  the class view-page (styles/side-views.css). `change` shows the new one, `drawn` runs once it is there,
 *  before it is seen */
export async function slideTo(
  direction: "forward" | "back",
  change: () => void,
  drawn?: () => void,
) {
  const oldTop = pageTop();
  const show = async () => {
    change();
    await isDrawn();
    drawn?.();
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !document.startViewTransition) {
    await show();
    return;
  }

  const { dataset, style } = document.documentElement;
  dataset.viewSlide = direction;
  const transition = document.startViewTransition(async () => {
    await show();
    const newTop = pageTop();
    // the old one leaves from where it was seen, however far either is scrolled
    style.setProperty("--slide-from", `${oldTop - newTop}px`);
    style.setProperty("--slide-under", `${SITE_BAR - newTop}px`);
  });
  running = transition;
  transition.ready.catch(() => undefined); // the next one can start before this one is ready

  await transition.finished;
  if (running === transition) {
    running = undefined;
    delete dataset.viewSlide;
    style.removeProperty("--slide-from");
    style.removeProperty("--slide-under");
  }
}
