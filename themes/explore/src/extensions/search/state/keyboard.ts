// The palette's keys: Esc closes, Tab switches the scope (then moves focus, kept inside), the
// arrows, Page Up/Down and Home/End move through the rows, Enter opens and Shift+Enter copies.
import type { RefObject } from "preact";
import type { Dispatch, StateUpdater } from "preact/hooks";
import type { Row } from "./types";

/** room kept above and below an element scrolled into view, in px */
const VIEW_MARGIN = 8;
/** rows Page Up and Page Down move by */
const PAGE_ROWS = 8;
/** the keyCode of a key an input method takes (some browsers send it without isComposing) */
const INPUT_METHOD_KEY_CODE = 229;
/** the keys that always move the choice (Home and End only when they would not move the caret) */
const MOVE_KEYS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp"]);

/** keep element in view inside the result list box (never scrolls the page) */
export function keepInView(
  box: HTMLElement | null,
  element: HTMLElement | null | undefined,
  top?: boolean,
) {
  if (!box || !element || !box.contains(element)) {
    return;
  }
  const start = top ? 0 : element.offsetTop - VIEW_MARGIN;
  const end = element.offsetTop + element.offsetHeight + VIEW_MARGIN;
  if (start < box.scrollTop) {
    box.scrollTop = start;
  } else if (end > box.scrollTop + box.clientHeight) {
    box.scrollTop = end - box.clientHeight;
  }
}

/** what the key handler needs from the palette */
export interface KeyContext {
  /** the dialog: Tab cycles through its field and visible buttons */
  root: RefObject<HTMLDivElement>;
  /** the search field */
  input: RefObject<HTMLInputElement>;
  /** the folder searched from ("" at the patch root: Tab only moves focus) */
  prefix: string;
  /** switches between the folder and the whole patch */
  setScope: Dispatch<StateUpdater<"dir" | "all">>;
  /** the rows shown */
  rows: Row[];
  /** the chosen row */
  chosen: number;
  /** the field is empty (the rows are recents) */
  empty: boolean;
  /** more results can be asked for (ArrowDown on the last row does) */
  canShowMore: boolean;
  /** asks for more results */
  askMore: () => void;
  /** chooses a row */
  setSelection: (index: number) => void;
  /** set when keys moved the choice: an effect then keeps the row in view */
  movedByKeys: { current: boolean };
  /** keeps an element in view inside the list (top: scrolled to the very top) */
  keep: (element: HTMLElement | null | undefined, top?: boolean) => void;
  /** puts focus back in the field */
  focusIn: () => void;
  /** closes the palette */
  onClose: () => void;
  /** opens a row (tab: in a new tab) */
  go: (row: Row, tab: boolean) => void;
  /** copies a row's link */
  doCopy: (row: Row) => void;
}

/** the palette's keydown handler */
export function keyHandler(context: KeyContext) {
  return (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      context.onClose();
      return;
    }
    const isInputMethodKey = e.isComposing || e.keyCode === INPUT_METHOD_KEY_CODE;
    if (isInputMethodKey) {
      return;
    }
    const inField = e.target === context.input.current;
    if (e.key === "Tab") {
      e.preventDefault();
      pressTab(e, inField, context);
    } else if (isMoveKey(e, inField, context.empty)) {
      e.preventDefault();
      moveChoice(e.key, inField, context);
    } else if (e.key === "Enter" && inField) {
      e.preventDefault();
      openChosen(e, context);
    }
  };
}

/** Tab in the field of a folder search switches the scope; otherwise (and with Shift) it moves
 *  focus, kept inside the dialog */
function pressTab(e: KeyboardEvent, inField: boolean, context: KeyContext) {
  if (inField && context.prefix !== "" && !e.shiftKey) {
    context.setScope((scope) => (scope === "dir" ? "all" : "dir"));
    return;
  }
  const direction = e.shiftKey ? -1 : 1;
  const nextFocus = nextFocusable(context.root.current, e.target as HTMLElement, direction);
  nextFocus?.focus({ preventScroll: true });
  context.keep(nextFocus);
}

/** the field and the visible buttons, in order: the next one from `from` (direction 1) or the
 *  previous one (-1), wrapping around */
function nextFocusable(root: HTMLDivElement | null, from: HTMLElement, direction: number) {
  const focusables = [...(root?.querySelectorAll<HTMLElement>("input,button") ?? [])].filter(
    (element) => element.tabIndex >= 0 && element.getClientRects().length > 0,
  );
  const count = focusables.length;
  return focusables[(focusables.indexOf(from) + direction + count) % count];
}

/** the arrows and Page Up/Down always move the choice; Home and End do unless they would move the
 *  caret in the query typed (Ctrl or Cmd with them always moves) */
function isMoveKey(e: KeyboardEvent, inField: boolean, empty: boolean) {
  if (MOVE_KEYS.has(e.key)) {
    return true;
  }
  const isEdgeKey = e.key === "Home" || e.key === "End";
  const movesCaret = inField && !empty && !e.ctrlKey && !e.metaKey;
  return isEdgeKey && !movesCaret;
}

/** chooses the row the key moves to; from a button, focus goes back to the field */
function moveChoice(key: string, inField: boolean, context: KeyContext) {
  if (context.rows.length === 0) {
    return;
  }
  const next = movedTo(key, context);
  context.movedByKeys.current = true;
  context.setSelection(next);
  if (!inField) {
    context.focusIn();
  }
}

/** the row a key moves to: End the last, Page Up/Down a page, Up one (from the first: the last),
 *  Down one (see rowBelow), Home the first */
function movedTo(key: string, context: KeyContext) {
  const { rows, chosen } = context;
  const last = rows.length - 1;
  switch (key) {
    case "End":
      return last;
    case "PageDown":
      return Math.min(last, chosen + PAGE_ROWS);
    case "PageUp":
      return Math.max(0, chosen - PAGE_ROWS);
    case "ArrowUp":
      return chosen <= 0 ? last : chosen - 1;
    case "ArrowDown":
      return rowBelow(context);
    default:
      return 0;
  }
}

/** one row down; from the last, the first of the results asked for next when there are more, else
 *  back to the first */
function rowBelow(context: KeyContext) {
  const { rows, chosen } = context;
  if (chosen < rows.length - 1) {
    return chosen + 1;
  }
  if (context.canShowMore) {
    context.askMore();
    return rows.length;
  }
  return 0;
}

/** Enter opens the chosen row (with Ctrl or Cmd: in a new tab); Shift+Enter copies its link */
function openChosen(e: KeyboardEvent, context: KeyContext) {
  const row = context.rows[context.chosen];
  if (!row) {
    return;
  }
  if (e.shiftKey) {
    context.doCopy(row);
  } else {
    context.go(row, e.ctrlKey || e.metaKey);
  }
}
