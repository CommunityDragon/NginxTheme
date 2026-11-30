// The panel's keys: arrows move the selection, Enter opens it, Esc closes it.
import { type Row, shownRows } from "../../../lib/rows";

/** what the keys read and do */
export interface KeyOptions {
  /** the selected file, if any */
  selected: () => Row | null;
  /** select a file from the keyboard */
  select: (row: Row) => void;
  /** close the selection (the phone's sheet slides out) */
  close: () => void;
  /** open a file's raw URL */
  open: (row: Row) => void;
}

/** arrow keys move the selection (by a row of cards in the grid), Enter opens the raw file, Esc
 *  closes it or leaves a field */
export function listenKeys({ selected, select, close, open }: KeyOptions) {
  const doc = document;
  doc.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as Element;
    const typing = target.closest?.("input,textarea,select,[contenteditable]");
    if (doc.querySelector("dialog[open]") || doc.getElementById("searchRoot")?.childElementCount)
      return;
    const current = selected();
    if (e.key === "Escape") {
      if (typing) (typing as HTMLElement).blur();
      else if (current) close();
      return;
    }
    if (!current || typing) return;
    if (e.key === "Enter") {
      if (target.closest("a,button")) return;
      open(current);
      return;
    }
    const isGrid = doc.documentElement.classList.contains("is-grid-view");
    const columns = (isGrid && Number(doc.getElementById("grid")?.dataset.cols)) || 1;
    const step =
      e.key === "ArrowDown"
        ? columns
        : e.key === "ArrowUp"
          ? -columns
          : e.key === "ArrowRight"
            ? 1
            : e.key === "ArrowLeft"
              ? -1
              : 0;
    if (!step) return;
    e.preventDefault();
    const rows = shownRows();
    const i = rows.indexOf(current);
    // skip folders: walk in the step's direction until a file
    for (let j = i + step; j >= 0 && j < rows.length; j += Math.sign(step))
      if (!rows[j].dir && (Math.abs(step) === 1 || (j - i) % columns === 0 || j === i + step)) {
        select(rows[j]);
        return;
      }
  });
}
