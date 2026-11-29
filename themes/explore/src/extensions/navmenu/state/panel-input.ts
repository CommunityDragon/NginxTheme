// The desktop popup's input: opens on hover (mouse) or click, closes on leave, outside press or
// Esc; arrows and Tab move through it.
import type { Panel } from "./panel";
import type { Toggle } from "./phone-sheet";
import type { Popup } from "./popup";

export interface InputDeps {
  popup: Popup;
  panel: Panel;
  /** the menu button: on a phone it toggles the sheet instead */
  pj: HTMLElement | null;
  phone: MediaQueryList;
  toggle: Toggle;
}

/** registers the listeners; returns openHovered, for a trigger already under the pointer */
export function panelInput({ popup, panel, pj, phone, toggle }: InputDeps) {
  const d = document;
  const { positioner: pos, triggers: bs, panels: ps } = popup;
  let hovAt = 0;

  // the next (or previous) trigger in the bar, its panel open if one is: Left/Right on a trigger,
  // or past a panel's edge column
  const step = (b: HTMLElement, by: number) => {
    const vis = bs.filter((x) => x.offsetParent);
    const n = vis[(vis.indexOf(b) + by + vis.length) % vis.length];
    if (!n) return;
    n.focus();
    if (panel.current >= 0) panel.show(bs.indexOf(n));
  };

  bs.forEach((b, i) => {
    b.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      panel.cancel();
      if (panel.current >= 0) {
        if (panel.current !== i) hovAt = Date.now();
        panel.show(i);
      } else
        panel.soon(() => {
          hovAt = Date.now();
          panel.show(i);
        });
    });
    b.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") panel.later();
    });
    b.addEventListener("click", (e) => {
      // a keyboard press (no pointer) moves focus into the sheet, and back to the button on close
      if (b === pj && phone.matches) return toggle(undefined, e.detail === 0);
      // a click right after hover opened it keeps it open (the pointer was on its way to click)
      if (panel.current === i && Date.now() - hovAt > 400) panel.hide();
      else panel.show(i);
    });
    b.addEventListener("keydown", (e) => {
      const k = e.key;
      if (b === pj && phone.matches) return; // the sheet's button, not a menubar trigger
      if (k === "ArrowDown" || (k === "Tab" && !e.shiftKey && panel.current === i)) {
        e.preventDefault();
        panel.show(i);
        panel.links()[0]?.focus();
      } else if (k === "ArrowRight" || k === "ArrowLeft") {
        e.preventDefault();
        step(b, k === "ArrowRight" ? 1 : -1);
      }
    });
  });

  pos.addEventListener("pointerenter", () => panel.keep());
  pos.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") panel.later();
  });
  pos.addEventListener("keydown", (e) => {
    const cur = panel.current;
    if (cur < 0) return;
    const ls = panel.links();
    const at = ls.indexOf(d.activeElement as HTMLElement);
    const k = e.key;
    // the two-column panels move like the grid they are: Up/Down by a row, Left/Right by a column
    const cols = getComputedStyle(ps[cur]).gridTemplateColumns.split(" ").length || 1;
    if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      const n = at < 0 ? 0 : at + (k === "ArrowDown" ? cols : -cols);
      if (n < 0) bs[cur]?.focus();
      else ls[Math.min(n, ls.length - 1)]?.focus();
    } else if ((k === "ArrowRight" || k === "ArrowLeft") && at >= 0) {
      e.preventDefault();
      const c = at % cols;
      const by = k === "ArrowRight" ? 1 : -1;
      if (c + by < 0 || c + by >= cols || !ls[at + by]) step(bs[cur], by);
      else ls[at + by].focus();
    } else if (k === "Tab") {
      // the panel lives at the end of <body>: keep Tab order as if it sat after its trigger
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        bs[cur]?.focus();
      } else if (!e.shiftKey && at === ls.length - 1) {
        // back on the trigger, the browser's own Tab carries on to whatever follows it
        bs[cur]?.focus();
        panel.hide();
      }
    }
  });

  d.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.current >= 0) panel.hide(true);
  });
  d.addEventListener(
    "pointerdown",
    (e) => {
      const t = e.target as Node;
      if (panel.current >= 0 && !pos.contains(t) && !bs.some((b) => b.contains(t))) panel.hide();
    },
    { passive: true },
  );
  addEventListener("resize", () => panel.hide(), { passive: true });
  pos.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) panel.hide();
  });

  // activated by the pointer over a trigger: its pointerenter came before this, so open it as that
  // would have (if the pointer is still there)
  return () => {
    const i = bs.findIndex((b) => b.matches(":hover"));
    if (i >= 0)
      panel.soon(() => {
        if (panel.current < 0 && bs[i].matches(":hover")) {
          hovAt = Date.now();
          panel.show(i);
        }
      });
  };
}
