// The desktop popup's input: opens on hover (mouse) or click, closes on leave, outside press or
// Esc; arrows and Tab move through it.
import type { Panel } from "./panel";
import type { Toggle } from "./phone-sheet";
import type { Popup } from "./popup";

/** what the panel's input works on */
export interface InputDeps {
  popup: Popup;
  panel: Panel;
  /** the menu button: on a phone it toggles the sheet instead */
  menuButton: HTMLElement | null;
  phone: MediaQueryList;
  toggle: Toggle;
}

/** registers the listeners; returns openHovered, for a trigger already under the pointer */
export function panelInput({ popup, panel, menuButton, phone, toggle }: InputDeps) {
  const doc = document;
  const { positioner, triggers, panels } = popup;
  let hoverOpenedAt = 0;

  // the next (or previous) trigger in the bar, its panel open if one is: Left/Right on a trigger,
  // or past a panel's edge column
  const step = (trigger: HTMLElement, step: number) => {
    const visible = triggers.filter((candidate) => candidate.offsetParent);
    const next = visible[(visible.indexOf(trigger) + step + visible.length) % visible.length];
    if (!next) return;
    next.focus();
    if (panel.current >= 0) panel.show(triggers.indexOf(next));
  };

  triggers.forEach((trigger, i) => {
    trigger.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      panel.cancel();
      if (panel.current >= 0) {
        if (panel.current !== i) hoverOpenedAt = Date.now();
        panel.show(i);
      } else
        panel.soon(() => {
          hoverOpenedAt = Date.now();
          panel.show(i);
        });
    });
    trigger.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") panel.later();
    });
    trigger.addEventListener("click", (e) => {
      // a keyboard press (no pointer) moves focus into the sheet, and back to the button on close
      if (trigger === menuButton && phone.matches) return toggle(undefined, e.detail === 0);
      // a click right after hover opened it keeps it open (the pointer was on its way to click)
      if (panel.current === i && Date.now() - hoverOpenedAt > 400) panel.hide();
      else panel.show(i);
    });
    trigger.addEventListener("keydown", (e) => {
      const key = e.key;
      // the sheet's button, not a menubar trigger
      if (trigger === menuButton && phone.matches) return;
      if (key === "ArrowDown" || (key === "Tab" && !e.shiftKey && panel.current === i)) {
        e.preventDefault();
        panel.show(i);
        panel.links()[0]?.focus();
      } else if (key === "ArrowRight" || key === "ArrowLeft") {
        e.preventDefault();
        step(trigger, key === "ArrowRight" ? 1 : -1);
      }
    });
  });

  positioner.addEventListener("pointerenter", () => panel.keep());
  positioner.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") panel.later();
  });
  positioner.addEventListener("keydown", (e) => {
    const current = panel.current;
    if (current < 0) return;
    const links = panel.links();
    const focused = links.indexOf(doc.activeElement as HTMLElement);
    const key = e.key;
    // the two-column panels move like the grid they are: Up/Down by a row, Left/Right by a column
    const columns = getComputedStyle(panels[current]).gridTemplateColumns.split(" ").length || 1;
    if (key === "ArrowDown" || key === "ArrowUp") {
      e.preventDefault();
      const target = focused < 0 ? 0 : focused + (key === "ArrowDown" ? columns : -columns);
      if (target < 0) triggers[current]?.focus();
      else links[Math.min(target, links.length - 1)]?.focus();
    } else if ((key === "ArrowRight" || key === "ArrowLeft") && focused >= 0) {
      e.preventDefault();
      const column = focused % columns;
      const direction = key === "ArrowRight" ? 1 : -1;
      if (column + direction < 0 || column + direction >= columns || !links[focused + direction])
        step(triggers[current], direction);
      else links[focused + direction].focus();
    } else if (key === "Tab") {
      // the panel lives at the end of <body>: keep Tab order as if it sat after its trigger
      if (e.shiftKey && focused <= 0) {
        e.preventDefault();
        triggers[current]?.focus();
      } else if (!e.shiftKey && focused === links.length - 1) {
        // back on the trigger, the browser's own Tab carries on to whatever follows it
        triggers[current]?.focus();
        panel.hide();
      }
    }
  });

  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.current >= 0) panel.hide(true);
  });
  doc.addEventListener(
    "pointerdown",
    (e) => {
      const target = e.target as Node;
      if (
        panel.current >= 0 &&
        !positioner.contains(target) &&
        !triggers.some((trigger) => trigger.contains(target))
      )
        panel.hide();
    },
    { passive: true },
  );
  addEventListener("resize", () => panel.hide(), { passive: true });
  positioner.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) panel.hide();
  });

  // activated by the pointer over a trigger: its pointerenter came before this, so open it as that
  // would have (if the pointer is still there)
  return () => {
    const i = triggers.findIndex((trigger) => trigger.matches(":hover"));
    if (i >= 0)
      panel.soon(() => {
        if (panel.current < 0 && triggers[i].matches(":hover")) {
          hoverOpenedAt = Date.now();
          panel.show(i);
        }
      });
  };
}
