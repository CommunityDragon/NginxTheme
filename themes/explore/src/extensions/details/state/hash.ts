// The selection lives in the URL hash (#f=<name>), so Back clears it and a link to it opens with it
// selected. The first selection pushes a history entry, the next ones replace it.
import type { Row } from "../../../lib/rows";

/** the selection's #f= hash for this folder's rows: read, write and Back */
export function selectionHash(rows: Row[], signal: AbortSignal) {
  let pushed = false;
  // from another page the browser does put the list back, as it does for any page
  const putBack = () => {
    history.scrollRestoration = "auto";
  };
  addEventListener("pagehide", putBack, { signal });
  return {
    /** the file a #f= hash names, if it is in this folder */
    read(): Row | null {
      const match = /^#f=(.+)$/.exec(location.hash);
      if (!match) {
        return null;
      }
      let name = match[1];
      try {
        name = decodeURIComponent(name);
      } catch {}
      return rows.find((row) => !row.dir && row.name === name) || null;
    },
    /** put the selection in the URL; `hadSelection` when a file was selected before */
    write(row: Row | null, hadSelection: boolean) {
      if (row) {
        const url = `${location.pathname}${location.search}#f=${encodeURIComponent(row.name)}`;
        if (hadSelection) {
          history.replaceState(history.state, "", url);
        } else {
          // Back to the folder leaves the list where it is by then: the browser would put it where it was when the
          // file was pressed, which is somewhere else once the row was brought into view (reveal.ts)
          history.scrollRestoration = "manual";
          history.pushState(history.state, "", url);
          putBack();
          pushed = true;
        }
      } else if (pushed) {
        pushed = false;
        history.back();
      } else {
        history.replaceState(history.state, "", location.pathname + location.search);
      }
    },
    /** Back or Forward moved off the entry this pushed */
    popped() {
      pushed = false;
    },
  };
}

/** the rules that mark the selected file's row in the list and its card in the grid */
export const selectedRule = (href: string) => {
  const quotedHref = JSON.stringify(href);
  return `#list tr:has(a[href=${quotedHref}]){background:var(--accent-soft)}html:not(.dark) #list tr:has(a[href=${quotedHref}]){background:#fff;box-shadow:var(--edge)}#grid .card[href=${quotedHref}] .card__thumb{outline:2px solid var(--accent);outline-offset:3px}`;
};
