// The page over another one. A picture from the site's search is in no address, so no page can be loaded with it: the
// one that is there is put away as it is (find.css), and the browser's Back brings it back. The entries of the
// history say in which load they were made: after another one, core loads them (src/core/main.ts).

import { pageUrl } from "../../../lib/page-url";
import { newPage, scrollBack } from "../../../lib/view-pages";
import { viewPath } from "../../../lib/view-root.ts";
import type { Finder } from "./finder";

const { documentElement: root } = document;
/** what the page under it does not get: its own keys would work on things that nobody sees */
const KEEPS_ITS_KEYS = "#nav,[popover],[role=dialog],dialog,#searchRoot";
const TYPING = "input,textarea,select";

interface OverPageOptions {
  /** the place of the page */
  box: HTMLElement;
  /** the tab's title */
  title: string;
  finder: Finder;
  /** aborted when the extension is turned off */
  ended: AbortSignal;
}

export function createOverPage({ box, title, finder, ended }: OverPageOptions) {
  let titleUnder = "";
  let isMissing = false;
  box.hidden = true;

  const isOpen = () => !box.hidden;

  function lay() {
    titleUnder = document.title;
    document.title = title;
    box.hidden = false;
    root.classList.add("has-page-over");
    // the page for an address that does not exist is dark, also in the light theme
    isMissing = root.classList.replace("pt-nf", "pt-dir");
  }

  function lift() {
    root.classList.remove("has-page-over");
    if (isMissing) {
      root.classList.replace("pt-dir", "pt-nf");
    }
    box.hidden = true;
    document.title = titleUnder;
  }

  /** the page with this picture, as the next one in the browser's history */
  function open(picture: File) {
    newPage();
    // what is under an address that does not exist has no page of its own
    const folder = window.CD.status ? pageUrl("/") : viewPath(location.pathname);
    const entry = { ...history.state, pageOver: performance.timeOrigin };
    history.replaceState(entry, "", `${folder}?view=find`);

    lay();
    window.scrollTo({ top: 0, behavior: "instant" });
    finder.give(picture, true);
    box.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }

  function onBackOrForward(event: PopStateEvent) {
    const isOver = event.state?.pageOver === performance.timeOrigin;
    if (!isOver) {
      if (isOpen()) {
        lift();
        scrollBack();
      }
      return;
    }
    if (!isOpen()) {
      lay();
    }
    // the page under it has no part in this; closing a phone's menu is the menu's
    if (!finder.isThere()) {
      event.stopImmediatePropagation();
      finder.follow(event);
    }
  }

  /** the page under it hears no keys; "/" goes to the field */
  function onKey(event: KeyboardEvent) {
    const target = event.target as Element;
    const isPlain = !(event.ctrlKey || event.metaKey || event.altKey);
    if (!isOpen() || !isPlain || target.closest(KEEPS_ITS_KEYS)) {
      return;
    }
    if (event.key === "/" && !target.closest(TYPING)) {
      event.preventDefault();
      box.querySelector("input")?.focus();
    }
    if (!box.contains(target)) {
      event.stopImmediatePropagation();
    }
  }

  addEventListener("popstate", onBackOrForward, { capture: true, signal: ended });
  addEventListener("keydown", onKey, { capture: true, signal: ended });
  // from here they would go on to the page under it
  box.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey)) {
      event.stopPropagation();
    }
  });
  ended.addEventListener("abort", () => isOpen() && lift());
  return { isOpen, open };
}
