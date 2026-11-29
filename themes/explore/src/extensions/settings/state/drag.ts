// Phones (bottom sheet): the header, grabber included, drags the sheet down. It follows the finger
// (translate, which nothing transitions while dragging); let go short of closing, it springs back.
// The header captures the pointer, so the click that ends a drag never lands on the dialog (close)
import type { Slide } from "./slide";

/** registers the dialog's pointer listeners */
export function sheetDrag(dlg: HTMLDialogElement, slide: Slide) {
  const phone = matchMedia("(max-width: 640px)");
  let drag: {
    id: number;
    y0: number;
    h: number;
    dy: number;
    on: boolean;
    v: number;
    y: number;
    t: number;
  } | null = null;
  dlg.addEventListener("pointerdown", (e) => {
    const el = e.target as Element;
    const hd = el.closest?.(".settings-sheet__header");
    if (drag || !hd || el.closest("button,a,input,select") || !phone.matches) return;
    if (slide.leaving || !dlg.classList.contains("is-shown") || !e.isPrimary || e.button) return;
    try {
      hd.setPointerCapture(e.pointerId);
    } catch {} // a pointer that is already gone: the drag ends on its own pointerup anyway
    drag = {
      id: e.pointerId,
      y0: e.clientY,
      h: dlg.offsetHeight,
      dy: 0,
      on: false,
      v: 0,
      y: e.clientY,
      t: e.timeStamp,
    };
  });
  dlg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = Math.max(0, e.clientY - drag.y0);
    // a few px of slop, so a tap on the title stays a tap
    if (!drag.on && dy < 5) return;
    drag.on = true;
    const dt = e.timeStamp - drag.t;
    if (dt > 0) drag.v = 0.6 * ((e.clientY - drag.y) / dt) + 0.4 * drag.v;
    drag.y = e.clientY;
    drag.t = e.timeStamp;
    drag.dy = dy;
    dlg.style.transition = "none";
    dlg.style.translate = `0 ${dy}px`;
  });
  const drop = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, dy, h, v, t } = drag;
    drag = null;
    if (!on) return;
    // a flick: still moving down fast when let go (a pause before letting go is no flick)
    const flick = e.type === "pointerup" && v > 0.5 && e.timeStamp - t < 80 && dy > 12;
    if (dy > h / 4 || flick) return slide.leave(true);
    // back up: quickly, eased out; at once with reduced motion
    dlg.style.transition = slide.still.matches
      ? "none"
      : "translate .2s ease-out, transform .3s cubic-bezier(.32,.72,0,1)";
    dlg.style.translate = "";
    const back = slide.count;
    setTimeout(() => {
      if (back === slide.count && !slide.leaving) dlg.style.transition = "";
    }, 240);
  };
  dlg.addEventListener("pointerup", drop);
  dlg.addEventListener("pointercancel", drop);
}
