// What choosing a row does: put a recent search back in the field, open the file or folder (here,
// in a new tab, or as another page), or copy its link.
import { copy } from "./copy";
import { dec } from "./paths";
import { remember } from "./recent";
import type { Row } from "./types";

export interface ActionContext {
  /** the field's text: remembered with what it opened */
  q: string;
  setQ: (q: string) => void;
  setLimit: (limit: number) => void;
  /** shows the busy bar while another page loads */
  setGoing: (going: boolean) => void;
  /** marks the row whose link was just copied */
  setCopied: (url: string) => void;
  /** the timer that clears that mark */
  copyTimer: { current: number };
  /** puts focus back in the field */
  focusIn: () => void;
  onClose: () => void;
}

const samePath = (u: URL) => dec(u.pathname) === dec(location.pathname);

export function rowActions(c: ActionContext) {
  const go = (r: Row, tab: boolean) => {
    if (r.q !== undefined) {
      c.setQ(r.q);
      c.setLimit(50);
      c.focusIn();
      return;
    }
    remember(c.q, r.url);
    if (tab) {
      window.open(r.url, "_blank", "noopener");
      return;
    }
    const u = new URL(r.view, location.href);
    if (samePath(u)) {
      // this folder: the details panel picks the file up from the hash
      c.onClose();
      if (u.hash && u.hash !== location.hash) location.hash = u.hash;
    } else if (r.view === r.url && !r.url.endsWith("/")) {
      c.onClose();
      location.assign(r.url);
    } else {
      // another explore page: stay up (with a busy bar) until it replaces this one
      c.setGoing(true);
      location.assign(r.view);
    }
  };
  const doCopy = (r: Row) => {
    if (!r.url) return;
    copy(location.origin + r.url);
    c.setCopied(r.url);
    clearTimeout(c.copyTimer.current);
    c.copyTimer.current = window.setTimeout(() => c.setCopied(""), 1600);
  };
  const rowClick = (r: Row, e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
      if (r.url) remember(c.q, r.url);
      return; // the browser opens it in a new tab or window
    }
    e.preventDefault();
    go(r, false);
  };
  const rowAux = (r: Row) => r.url && remember(c.q, r.url);
  return { go, doCopy, rowClick, rowAux };
}
