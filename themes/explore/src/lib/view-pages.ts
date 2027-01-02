// A view with pages of its own, a list and one for each thing in it: every page is an entry of the browser's
// history, which also keeps how far it was scrolled when it was left. The list is in the sheet of the view
// (core/tear.ts), and a thing comes up in another one over it (components/Tearsheet), which covers it.
import { hurry, isLowering, lower, rising } from "./sheet-motion";

/** the site's bar stays over the page's top */
const SITE_BAR = 60;
/** where a view starts under it */
const BAR = SITE_BAR + 24;

/** how a page comes in: beside the one before, or in a sheet over it and away again */
export type Direction = "forward" | "back" | "up" | "down";

/** the same for a list ("" for its key) and the things of it, which come up over it and go down again */
export function directionOf(before: { key: string }, after: { key: string }, isBack: boolean) {
  if ((before.key === "") === (after.key === "")) {
    return isBack ? "back" : "forward";
  }
  return after.key === "" ? "down" : "up";
}

/** what an entry of the history keeps */
interface EntryState {
  viewScroll?: number;
  /** how many pages of the view are before it */
  viewDepth?: number;
  /** of a thing: the same of the list under it, none when one went to the thing itself */
  viewUnder?: number;
}

const entryNow = (): EntryState => window.history.state ?? {};

/** the sheet of the view itself */
const VIEW_SHEET = "tear";

/** the sheet over everything else */
const topSheet = () =>
  [...document.querySelectorAll<HTMLDialogElement>("dialog.tearsheet[open]")].at(-1);

/** what scrolls now: the page of a sheet, or the window */
const scrollBox = () => topSheet()?.querySelector(".tearsheet__body") ?? undefined;

/** how many pages of the view the visitor has opened before this one, to tell Back from Forward */
export const pageDepth = () => entryNow().viewDepth ?? 0;

/** a new entry for another page; the caller writes its address */
export function newPage() {
  const { history, scrollY } = window;
  const box = scrollBox();
  const sheet = topSheet();
  const isInThing = sheet !== undefined && sheet.id !== VIEW_SHEET;
  const viewUnder = isInThing ? entryNow().viewUnder : pageDepth();
  const viewDepth = pageDepth() + 1;
  history.replaceState({ ...history.state, viewScroll: box?.scrollTop ?? scrollY }, "");
  history.pushState({ ...history.state, viewScroll: 0, viewDepth, viewUnder }, "");
}

let isToList = false;

/** from a thing to its list, for what closes the thing otherwise (leaveSheet) */
export function toList(leave: () => void) {
  isToList = true;
  leave();
  isToList = false;
}

/** on the way back from a sheet, which takes the browser a moment: a second press would go back further */
let isLeaving = false;

const stayHere = () => {
  isLeaving = false;
};

/** closes a thing: back to the list it came up over, however many were opened in it. One that somebody went to without
 *  the list goes with the whole sheet of the view, but to its list with `openList` */
export function leaveSheet(openList: () => void) {
  const { viewDepth = 0, viewUnder } = entryNow();
  if (isLeaving || isLowering()) {
    return;
  }
  if (viewUnder === undefined) {
    if (isToList) {
      openList();
    } else {
      document.getElementById("tearX")?.click();
    }
    return;
  }
  isLeaving = true;
  window.addEventListener("popstate", stayHere, { once: true });
  window.history.go(viewUnder - viewDepth);
}

/** up to the start of the page */
export function toTop() {
  const box = scrollBox();
  if (box) {
    box.scrollTop = 0;
  }
}

/** to where the page was left; it has to be drawn again */
export function scrollBack() {
  const { viewScroll } = entryNow();
  if (viewScroll !== undefined) {
    (scrollBox() ?? window).scrollTo({ top: viewScroll, behavior: "instant" });
  }
}

/** after Back or Forward: the same, once it is drawn */
export const toWhereItWas = () => requestAnimationFrame(scrollBack);

/** the page that shows, which slides beside another: the one in the sheet, when there is one */
const pageNow = (selector: string) =>
  (scrollBox() ?? document).querySelector<HTMLElement>(selector) ?? undefined;

/** how far its top is below the window's */
const topOf = (page?: HTMLElement) => page?.getBoundingClientRect().top ?? BAR;

/** the end of the bar that a page goes away under: the sheet's or the site's */
const barBottom = () =>
  topSheet()?.querySelector(".tearsheet__bar")?.getBoundingClientRect().bottom ?? SITE_BAR;

const list = <T>(one: T | undefined) => (one ? [one] : []);

/** preact draws in a microtask */
const isDrawn = () => new Promise((resolve) => setTimeout(resolve));

let moving: HTMLElement | undefined;

/** what moves has a name for the styles (side-views.css) for as long as it does: with two of the same name nothing
 *  would move */
function setMoving(element: HTMLElement | undefined) {
  moving?.style.removeProperty("view-transition-name");
  element?.style.setProperty("view-transition-name", "view-page");
  moving = element;
}

let running: ViewTransition | undefined;
let lowering: Promise<void> | undefined;

/** one page takes the place of another, and the rest of the view stands still: both slide (the class view-page),
 *  or a sheet comes up over the page or goes down. `change` shows the new one, `drawn` runs once it is there,
 *  before it is seen. `page` is another selector when only a part of the page has others beside it */
export async function slideTo(
  direction: Direction,
  change: () => void | Promise<void>,
  drawn?: () => void,
  page = ".view-page",
) {
  const show = async () => {
    await change();
    await isDrawn();
    drawn?.();
  };
  // one that goes down is gone before the next page comes
  hurry();
  await lowering;
  if (direction === "up") {
    await rising(show);
    return;
  }
  if (direction === "down") {
    lowering = lower(list(topSheet()), show);
    await lowering;
    return;
  }

  const oldTop = topOf(pageNow(page));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !document.startViewTransition) {
    await show();
    return;
  }

  const { dataset, style } = document.documentElement;
  dataset.viewSlide = direction;
  setMoving(pageNow(page));
  const transition = document.startViewTransition(async () => {
    setMoving(undefined);
    await show();
    const newTop = topOf(pageNow(page));
    // the old one leaves from where it was seen, however far either is scrolled
    style.setProperty("--slide-from", `${oldTop - newTop}px`);
    style.setProperty("--slide-under", `${barBottom() - newTop}px`);
    setMoving(pageNow(page));
  });
  running = transition;
  transition.ready.catch(() => undefined); // the next one can start before this one is ready

  await transition.finished;
  if (running === transition) {
    running = undefined;
    setMoving(undefined);
    delete dataset.viewSlide;
    style.removeProperty("--slide-from");
    style.removeProperty("--slide-under");
  }
}
