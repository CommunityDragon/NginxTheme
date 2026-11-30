// The palette's keys: Esc closes, Tab switches the scope (then moves focus, kept inside), the
// arrows, Page Up/Down and Home/End move through the rows, Enter opens and Shift+Enter copies.
import type { RefObject } from "preact";
import type { Dispatch, StateUpdater } from "preact/hooks";
import type { Row } from "./types";

/** keep element in view inside the result list box (never scrolls the page) */
export function keepInView(
  box: HTMLElement | null,
  element: HTMLElement | null | undefined,
  top?: boolean,
) {
  if (!box || !element || !box.contains(element)) return;
  const start = top ? 0 : element.offsetTop - 8;
  const end = element.offsetTop + element.offsetHeight + 8;
  if (start < box.scrollTop) box.scrollTop = start;
  else if (end > box.scrollTop + box.clientHeight) box.scrollTop = end - box.clientHeight;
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
  /** how many results to ask for */
  setLimit: Dispatch<StateUpdater<number>>;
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
  const { root, input, prefix, rows, chosen, empty, canShowMore } = context;
  const rowCount = rows.length;
  return (e: KeyboardEvent) => {
    const key = e.key;
    if (key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      context.onClose();
      return;
    }
    if (e.isComposing || e.keyCode === 229) return;
    const target = e.target as HTMLElement;
    const inField = target === input.current;
    if (key === "Tab") {
      e.preventDefault();
      if (inField && prefix && !e.shiftKey) {
        context.setScope((scope) => (scope === "dir" ? "all" : "dir"));
        return;
      }
      // focus stays inside: the field and the visible buttons, in order
      const focusables = [
        ...(root.current?.querySelectorAll<HTMLElement>("input,button") ?? []),
      ].filter((element) => element.tabIndex >= 0 && element.getClientRects().length);
      const nextFocus =
        focusables[
          (focusables.indexOf(target) + (e.shiftKey ? -1 : 1) + focusables.length) %
            focusables.length
        ];
      nextFocus?.focus({ preventScroll: true });
      context.keep(nextFocus);
      return;
    }
    const edge = key === "Home" || key === "End";
    if (
      key === "ArrowDown" ||
      key === "ArrowUp" ||
      key === "PageDown" ||
      key === "PageUp" ||
      (edge && (e.ctrlKey || e.metaKey || !inField || empty))
    ) {
      e.preventDefault();
      if (!rowCount) return;
      let next = 0;
      if (key === "End") next = rowCount - 1;
      else if (key === "PageDown") next = Math.min(rowCount - 1, chosen + 8);
      else if (key === "PageUp") next = Math.max(0, chosen - 8);
      else if (key === "ArrowUp") next = chosen <= 0 ? rowCount - 1 : chosen - 1;
      else if (key === "ArrowDown") {
        if (chosen < rowCount - 1) next = chosen + 1;
        else if (canShowMore) {
          context.setLimit((previous) => previous + 100);
          next = rowCount;
        }
      }
      context.movedByKeys.current = true;
      context.setSelection(next);
      if (!inField) context.focusIn();
      return;
    }
    if (key === "Enter" && inField) {
      e.preventDefault();
      const row = rows[chosen];
      if (!row) return;
      if (e.shiftKey) context.doCopy(row);
      else context.go(row, e.ctrlKey || e.metaKey);
    }
  };
}
