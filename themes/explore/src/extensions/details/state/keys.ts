// The panel's keys: arrows move the selection, Enter opens it, Esc closes it.
import { type Row, shownRows } from "../../../lib/rows";

/** what the keys read and do */
export interface KeyOptions {
  /** aborted when the extension turns off */
  signal: AbortSignal;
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
export function listenKeys(options: KeyOptions) {
  document.addEventListener(
    "keydown",
    (e) => {
      onKey(e, options);
    },
    { signal: options.signal },
  );
}

function onKey(e: KeyboardEvent, { selected, select, close, open }: KeyOptions) {
  if (isTakenElsewhere(e)) {
    return;
  }

  const target = e.target as Element;
  const typing = target.closest?.("input,textarea,select,[contenteditable]");
  const current = selected();

  if (e.key === "Escape") {
    escapeKey(typing, current, close);
    return;
  }
  if (!current || typing) {
    return;
  }

  if (e.key === "Enter") {
    // a focused link or button takes its own Enter
    if (!target.closest("a,button")) {
      open(current);
    }
    return;
  }
  moveSelection(e, current, select);
}

/** a modified key, one a handler before took, or one for an open dialog or the search */
function isTakenElsewhere(e: KeyboardEvent) {
  const isModified = e.metaKey || e.ctrlKey || e.altKey;
  if (e.defaultPrevented || isModified) {
    return true;
  }
  const doc = document;
  return Boolean(
    doc.querySelector("dialog[open]") || doc.getElementById("searchRoot")?.childElementCount,
  );
}

/** Esc leaves a field, or else closes the selection */
function escapeKey(typing: Element | null | undefined, current: Row | null, close: () => void) {
  if (typing) {
    (typing as HTMLElement).blur();
  } else if (current) {
    close();
  }
}

/** an arrow selects the next file that way: in the grid, Up and Down go by a row of cards */
function moveSelection(e: KeyboardEvent, current: Row, select: (row: Row) => void) {
  const columns = gridColumns();
  const step = arrowStep(e.key, columns);
  if (!step) {
    return;
  }
  e.preventDefault();
  const rows = shownRows();
  const next = nextFile(rows, rows.indexOf(current), { step, columns });
  if (next) {
    select(next);
  }
}

/** the grid's cards per row; 1 in the list */
function gridColumns() {
  const isGrid = document.documentElement.classList.contains("is-grid-view");
  return (isGrid && Number(document.getElementById("grid")?.dataset.cols)) || 1;
}

/** how far an arrow moves in the shown rows; 0 for any other key */
function arrowStep(key: string, columns: number) {
  switch (key) {
    case "ArrowDown":
      return columns;
    case "ArrowUp":
      return -columns;
    case "ArrowRight":
      return 1;
    case "ArrowLeft":
      return -1;
    default:
      return 0;
  }
}

/** an arrow's move through the shown rows: by `step` rows, with `columns` cards per row */
interface ArrowMove {
  step: number;
  columns: number;
}

/** the first file from `from` by the move's step, skipping folders: walks the step's way until a
 *  file in the same column, or on the very next spot */
function nextFile(rows: Row[], from: number, { step, columns }: ArrowMove) {
  const isSideStep = Math.abs(step) === 1;
  for (let j = from + step; j >= 0 && j < rows.length; j += Math.sign(step)) {
    const isInColumn = isSideStep || (j - from) % columns === 0 || j === from + step;
    if (!rows[j].dir && isInColumn) {
      return rows[j];
    }
  }
  return undefined;
}
