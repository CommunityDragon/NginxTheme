import { type Row, shownRows } from "../../../lib/rows";

export interface KeyOptions {
  /** the selected file, if any */
  selected: () => Row | null;
  /** select a file from the keyboard */
  select: (r: Row) => void;
  /** close the selection (the phone's sheet slides out) */
  close: () => void;
  /** open a file's raw URL */
  open: (r: Row) => void;
}

// Arrow keys move the selection (by a row of cards in the grid), Enter opens the raw file, Esc
// closes it or leaves a field
export function listenKeys({ selected, select, close, open }: KeyOptions) {
  const d = document;
  d.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target as Element;
    const typing = tg.closest?.("input,textarea,select,[contenteditable]");
    if (d.querySelector("dialog[open]") || d.getElementById("searchRoot")?.childElementCount)
      return;
    const sel = selected();
    if (e.key === "Escape") {
      if (typing) (typing as HTMLElement).blur();
      else if (sel) close();
      return;
    }
    if (!sel || typing) return;
    if (e.key === "Enter") {
      if (tg.closest("a,button")) return;
      open(sel);
      return;
    }
    const grid = d.documentElement.classList.contains("gv");
    const cols = (grid && Number(d.getElementById("grid")?.dataset.cols)) || 1;
    const step =
      e.key === "ArrowDown"
        ? cols
        : e.key === "ArrowUp"
          ? -cols
          : e.key === "ArrowRight"
            ? 1
            : e.key === "ArrowLeft"
              ? -1
              : 0;
    if (!step) return;
    e.preventDefault();
    const list = shownRows();
    const i = list.indexOf(sel);
    // skip folders: walk in the step's direction until a file
    for (let j = i + step; j >= 0 && j < list.length; j += Math.sign(step))
      if (!list[j].dir && (Math.abs(step) === 1 || (j - i) % cols === 0 || j === i + step)) {
        select(list[j]);
        return;
      }
  });
}
