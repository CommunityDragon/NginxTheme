// The selection lives in the URL hash (#f=<name>), so Back clears it and a link to it opens with it
// selected. The first selection pushes a history entry, the next ones replace it.
import type { Row } from "../../../lib/rows";

export function selectionHash(all: Row[]) {
  let pushed = false;
  return {
    /** the file a #f= hash names, if it is in this folder */
    read(): Row | null {
      const m = /^#f=(.+)$/.exec(location.hash);
      if (!m) return null;
      let n = m[1];
      try {
        n = decodeURIComponent(n);
      } catch {}
      return all.find((r) => !r.dir && r.name === n) || null;
    },
    /** put the selection in the URL; `had` when a file was selected before */
    write(r: Row | null, had: boolean) {
      if (r) {
        const u = `${location.pathname}${location.search}#f=${encodeURIComponent(r.name)}`;
        if (had) history.replaceState(history.state, "", u);
        else {
          history.pushState(history.state, "", u);
          pushed = true;
        }
      } else if (pushed) {
        pushed = false;
        history.back();
      } else history.replaceState(history.state, "", location.pathname + location.search);
    },
    /** Back or Forward moved off the entry this pushed */
    popped() {
      pushed = false;
    },
  };
}

/** the rules that mark the selected file's row in the list and its card in the grid */
export const selectedRule = (href: string) => {
  const a = JSON.stringify(href);
  return `#list tr:has(a[href=${a}]){background:var(--accent-soft)}html:not(.dark) #list tr:has(a[href=${a}]){background:#fff;box-shadow:var(--edge)}#grid .card[href=${a}] .th{outline:2px solid var(--accent);outline-offset:3px}`;
};
