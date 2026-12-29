// What choosing a row does: put a recent search back in the field, open the file or folder (here,
// in a new tab, or as another page), or copy its link.
import { pageUrl } from "../../../lib/page-url";
import { copy } from "./copy";
import { decodeSafely } from "./decode";
import { remember } from "./recent";
import { session } from "./session";
import type { Row } from "./types";

/** what the row actions need from the palette */
export interface ActionContext {
  /** the field's text: remembered with what it opened */
  query: string;
  /** puts a recent search back in the field */
  askFor: (text: string) => void;
  /** shows the busy bar while another page loads */
  setGoing: (going: boolean) => void;
  /** marks the row whose link was just copied, for a moment */
  markCopied: (url: string) => void;
  /** puts focus back in the field */
  focusIn: () => void;
  /** closes the palette */
  onClose: () => void;
}

const samePath = (target: URL) =>
  decodeSafely(target.pathname) === decodeSafely(window.CD.pathname);

/** the row handlers: go (open it, or put a recent search back), doCopy, rowClick (a plain click
 *  opens here; a modified one is left to the browser) and rowAux (a middle click) */
export function rowActions(context: ActionContext) {
  const go = (row: Row, tab: boolean) => goTo(row, tab, context);
  const doCopy = (row: Row) => copyLink(row, context);

  const rowClick = (row: Row, e: MouseEvent) => {
    const isLeftToBrowser = e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0;
    if (isLeftToBrowser) {
      // the browser opens it in a new tab or window
      if (row.url) {
        note(row, context);
      }
      return;
    }
    e.preventDefault();
    go(row, false);
  };

  const rowAux = (row: Row) => {
    if (row.url) {
      note(row, context);
    }
  };

  return { go, doCopy, rowClick, rowAux };
}

/** the recents keep the text, and the file or folder it led to; a page is found again by the text */
const note = (row: Row, { query }: ActionContext) => remember(query, row.isPage ? "" : row.url);

/** a recent search goes back in the field; a file or folder opens (tab: in a new tab) */
function goTo(row: Row, tab: boolean, context: ActionContext) {
  if (row.query !== undefined) {
    context.askFor(row.query);
    context.focusIn();
    return;
  }
  note(row, context);
  if (tab) {
    window.open(pageUrl(row.url), "_blank", "noopener");
    return;
  }
  openHere(row, context);
}

/** opens a row in this tab: in this folder (the details panel), as the raw file, or as another
 *  explore page */
function openHere(row: Row, context: ActionContext) {
  const target = new URL(row.view, location.href);
  const isRawFile = !row.isPage && row.view === row.url && !row.url.endsWith("/");
  if (row.isPage && samePath(target) && target.search === location.search) {
    // this page: the browser scrolls to the ability in the hash
    session.afterClose = target.hash ? () => location.replace(target.hash) : null;
    context.onClose();
  } else if (!row.isPage && samePath(target)) {
    // this folder: the details panel picks the file up from the hash
    context.onClose();
    if (target.hash && target.hash !== location.hash) {
      location.hash = target.hash;
    }
  } else if (isRawFile) {
    context.onClose();
    location.assign(row.url);
  } else {
    // another explore page: stay up (with a busy bar) until it replaces this one
    context.setGoing(true);
    location.assign(pageUrl(row.view));
  }
}

/** copies a row's link (a recent search has none) */
function copyLink(row: Row, context: ActionContext) {
  if (!row.url) {
    return;
  }
  copy(location.origin + pageUrl(row.url));
  context.markCopied(row.url);
}
