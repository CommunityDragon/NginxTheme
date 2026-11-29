// The palette's keys: Esc closes, Tab switches the scope (then moves focus, kept inside), the
// arrows, Page Up/Down and Home/End move through the rows, Enter opens and Shift+Enter copies.
import type { RefObject } from "preact";
import type { Dispatch, StateUpdater } from "preact/hooks";
import type { Row } from "./types";

/** keep el in view inside the result list box (never scrolls the page) */
export function keepInView(
  box: HTMLElement | null,
  el: HTMLElement | null | undefined,
  top?: boolean,
) {
  if (!box || !el || !box.contains(el)) return;
  const a = top ? 0 : el.offsetTop - 8;
  const b = el.offsetTop + el.offsetHeight + 8;
  if (a < box.scrollTop) box.scrollTop = a;
  else if (b > box.scrollTop + box.clientHeight) box.scrollTop = b - box.clientHeight;
}

export interface KeyContext {
  /** the dialog: Tab cycles through its field and visible buttons */
  root: RefObject<HTMLDivElement>;
  inp: RefObject<HTMLInputElement>;
  /** the folder searched from ("" at the patch root: Tab only moves focus) */
  prefix: string;
  setScope: Dispatch<StateUpdater<"dir" | "all">>;
  rows: Row[];
  /** the chosen row */
  cur: number;
  /** the field is empty (the rows are recents) */
  empty: boolean;
  /** more results can be asked for (ArrowDown on the last row does) */
  canMore: boolean;
  setLimit: Dispatch<StateUpdater<number>>;
  setSel: (i: number) => void;
  /** set when keys moved the choice: an effect then keeps the row in view */
  kbSel: { current: boolean };
  keep: (el: HTMLElement | null | undefined, top?: boolean) => void;
  focusIn: () => void;
  onClose: () => void;
  go: (r: Row, tab: boolean) => void;
  doCopy: (r: Row) => void;
}

export function keyHandler(c: KeyContext) {
  const { root, inp, prefix, rows, cur, empty, canMore } = c;
  const n = rows.length;
  return (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      c.onClose();
      return;
    }
    if (e.isComposing || e.keyCode === 229) return;
    const tg = e.target as HTMLElement;
    const inInp = tg === inp.current;
    if (k === "Tab") {
      e.preventDefault();
      if (inInp && prefix && !e.shiftKey) {
        c.setScope((s) => (s === "dir" ? "all" : "dir"));
        return;
      }
      // focus stays inside: the field and the visible buttons, in order
      const f = [...(root.current?.querySelectorAll<HTMLElement>("input,button") ?? [])].filter(
        (x) => x.tabIndex >= 0 && x.getClientRects().length,
      );
      const nx = f[(f.indexOf(tg) + (e.shiftKey ? -1 : 1) + f.length) % f.length];
      nx?.focus({ preventScroll: true });
      c.keep(nx);
      return;
    }
    const edge = k === "Home" || k === "End";
    if (
      k === "ArrowDown" ||
      k === "ArrowUp" ||
      k === "PageDown" ||
      k === "PageUp" ||
      (edge && (e.ctrlKey || e.metaKey || !inInp || empty))
    ) {
      e.preventDefault();
      if (!n) return;
      let i = 0;
      if (k === "End") i = n - 1;
      else if (k === "PageDown") i = Math.min(n - 1, cur + 8);
      else if (k === "PageUp") i = Math.max(0, cur - 8);
      else if (k === "ArrowUp") i = cur <= 0 ? n - 1 : cur - 1;
      else if (k === "ArrowDown") {
        if (cur < n - 1) i = cur + 1;
        else if (canMore) {
          c.setLimit((l) => l + 100);
          i = n;
        }
      }
      c.kbSel.current = true;
      c.setSel(i);
      if (!inInp) c.focusIn();
      return;
    }
    if (k === "Enter" && inInp) {
      e.preventDefault();
      const r = rows[cur];
      if (!r) return;
      if (e.shiftKey) c.doCopy(r);
      else c.go(r, e.ctrlKey || e.metaKey);
    }
  };
}
