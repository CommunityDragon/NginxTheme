// What choosing a row does: put a recent search back in the field, open the file or folder (here,
// in a new tab, or as another page), or copy its link.
import { copy } from "./copy";
import { decodeSafely } from "./paths";
import { remember } from "./recent";
import type { Row } from "./types";

/** what the row actions need from the palette */
export interface ActionContext {
  /** the field's text: remembered with what it opened */
  query: string;
  /** puts a recent search back in the field */
  setQuery: (query: string) => void;
  /** how many results to ask for */
  setLimit: (limit: number) => void;
  /** shows the busy bar while another page loads */
  setGoing: (going: boolean) => void;
  /** marks the row whose link was just copied */
  setCopied: (url: string) => void;
  /** the timer that clears that mark */
  copyTimer: { current: number };
  /** puts focus back in the field */
  focusIn: () => void;
  /** closes the palette */
  onClose: () => void;
}

const samePath = (target: URL) => decodeSafely(target.pathname) === decodeSafely(location.pathname);

/** the row handlers: go (open it, or put a recent search back), doCopy, rowClick (a plain click
 *  opens here; a modified one is left to the browser) and rowAux (a middle click) */
export function rowActions(context: ActionContext) {
  const go = (row: Row, tab: boolean) => {
    if (row.query !== undefined) {
      context.setQuery(row.query);
      context.setLimit(50);
      context.focusIn();
      return;
    }
    remember(context.query, row.url);
    if (tab) {
      window.open(row.url, "_blank", "noopener");
      return;
    }
    const target = new URL(row.view, location.href);
    if (samePath(target)) {
      // this folder: the details panel picks the file up from the hash
      context.onClose();
      if (target.hash && target.hash !== location.hash) location.hash = target.hash;
    } else if (row.view === row.url && !row.url.endsWith("/")) {
      context.onClose();
      location.assign(row.url);
    } else {
      // another explore page: stay up (with a busy bar) until it replaces this one
      context.setGoing(true);
      location.assign(row.view);
    }
  };
  const doCopy = (row: Row) => {
    if (!row.url) return;
    copy(location.origin + row.url);
    context.setCopied(row.url);
    clearTimeout(context.copyTimer.current);
    context.copyTimer.current = window.setTimeout(() => context.setCopied(""), 1600);
  };
  const rowClick = (row: Row, e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
      if (row.url) remember(context.query, row.url);
      return; // the browser opens it in a new tab or window
    }
    e.preventDefault();
    go(row, false);
  };
  const rowAux = (row: Row) => row.url && remember(context.query, row.url);
  return { go, doCopy, rowClick, rowAux };
}
