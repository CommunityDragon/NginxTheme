// The sheet that the pages of extensions come up in, over the page one is on (#tear, pages/_layout.html). router.ts
// says which page is open; this shows it: the sheet rises, the extension's code runs in it for as long as its page is
// open, and what that did is undone when it closes or another page takes its place.

import { lockPage } from "../lib/page-lock";
import { createSheetDrag } from "../lib/sheet-drag";
import { lower, raise, rising } from "../lib/sheet-motion";
import { pageDepth, slideTo } from "../lib/view-pages";
import { $, CD, htmlClasses } from "./dom";
import type { Host } from "./ext/host";
import { routeOf } from "./route";
import type { OpenPage } from "./router";

/** what to show */
interface Showing {
  /** none: the sheet closes */
  page?: OpenPage;
  /** the phone has moved the page already, with a swipe */
  isMoved: boolean;
  /** nothing else was opened since */
  isStill: () => boolean;
}

/** how long a page that one comes back to has to grow as high as it was left */
const SCROLL_BACK_MS = 3000;

const sheet = $<HTMLDialogElement>("tear") as HTMLDialogElement;
const body = $("tearBody") as HTMLElement;

/** ends what the extension does in the sheet */
let visit: AbortController | undefined;
let depth = pageDepth();
/** one change after the other */
let last: Promise<unknown> = Promise.resolve();

export function showPage(host: Host, showing: Showing) {
  const { page } = showing;
  const isBack = pageDepth() < depth;
  depth = pageDepth();
  host.load(page?.entry.owner ?? "")?.catch(() => undefined);
  last = last
    .then(() => change(host, showing, isBack))
    .catch((error) => console.error("[cd] page", error));
  describe(host, page);
}

async function change(host: Host, { page, isMoved, isStill }: Showing, isBack: boolean) {
  if (!isStill()) {
    return;
  }
  if (!page) {
    await hide(isMoved);
    return;
  }
  if (!sheet.open) {
    await open(host, page);
  }
  const { owner } = page.entry;
  const code = host.load(owner);
  const [module, runtime] = await Promise.all([code, import("./ext/runtime")]).catch(() => []);
  if (!isStill()) {
    return;
  }
  if (!module || !runtime) {
    host.closePage();
    host.failToLoad(owner);
    return;
  }

  const isFirst = visit === undefined;
  const show = async () => {
    visit?.abort();
    visit = new AbortController();
    name(page);
    body.scrollTop = 0;
    const route = routeOf(page.address.pathname, page.entry.view);
    await runtime.openPage(host, owner, module, route, visit);
  };
  if (isFirst || isMoved) {
    await show();
  } else {
    // one page takes the place of another
    await new Promise<void>((drawn) => {
      slideTo(isBack ? "back" : "forward", show, drawn, ".view-page, #tearPage");
    });
  }
  scrollBack();
}

/** it stands there when its address was opened, and comes up when something was pressed */
async function open(host: Host, page: OpenPage) {
  const isThere = htmlClasses.contains("has-route");
  const show = async () => {
    name(page);
    sheet.showModal();
    htmlClasses.remove("has-route");
    raise(sheet);
    sheet.focus({ preventScroll: true });
    lockPage(sheet, true);
  };
  listen(host);
  await (isThere ? show() : rising(show));
}

let isListening = false;

function listen(host: Host) {
  if (isListening) {
    return;
  }
  isListening = true;
  const close = () => host.closePage();
  sheet.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) {
      close();
    }
  });
  $("tearX")?.addEventListener("click", close);
  createSheetDrag(sheet, close, new AbortController().signal);
}

/** with the thing that is open over its list, which has the same place */
async function hide(isMoved: boolean) {
  const end = async () => {
    visit?.abort();
    visit = undefined;
    lockPage(sheet, false);
    sheet.close();
  };
  if (!sheet.open) {
    return;
  }
  const over = [...sheet.querySelectorAll<HTMLDialogElement>("dialog.tearsheet[open]")];
  await (isMoved ? end() : lower([sheet, ...over], end));
}

/** a word of its own in this game, or else the view's: data-vmodels_val */
function name({ entry, address }: OpenPage) {
  const title = $("tearName") as HTMLElement;
  const { dataset } = title;
  const game = address.pathname.split("/")[1];
  const own = `${entry.view}_${game}`;
  const key = dataset[`v${own}`] ? own : entry.view;
  title.textContent = CD.t(`tools.${key}`, dataset[`v${key}`] ?? "");
  sheet.dataset.view = entry.view;
}

/** to where the page was left: it can take a moment until it is as high again */
function scrollBack() {
  const top: number = history.state?.viewScroll ?? 0;
  if (top === 0) {
    return;
  }
  const until = performance.now() + SCROLL_BACK_MS;
  const ended = visit?.signal;
  let isTouched = false;
  const touch = () => {
    isTouched = true;
  };

  for (const type of ["wheel", "pointerdown", "keydown"]) {
    body.addEventListener(type, touch, { once: true, passive: true, signal: ended });
  }
  const step = () => {
    if (isTouched || ended?.aborted || performance.now() > until) {
      return;
    }
    body.scrollTop = top;
    if (Math.abs(body.scrollTop - top) > 1) {
      requestAnimationFrame(step);
    }
  };
  step();
}

/** the title of the tab, and what a search engine reads */
async function describe(host: Host, page?: OpenPage) {
  const { seo } = await import("./seo");
  if (page) {
    seo(CD, routeOf(page.address.pathname, page.entry.view), page.address);
  } else {
    delete CD.subject;
    seo(CD, host.route);
  }
}
