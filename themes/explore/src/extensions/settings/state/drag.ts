// Phones (bottom sheet): the header, grabber included, drags the sheet down. It follows the finger
// (translate, which nothing transitions while dragging); let go short of closing, it springs back.
// The header captures the pointer, so the click that ends a drag never lands on the dialog (close).
import type { Slide } from "./slide";

/** registers the dialog's pointer listeners */
export function sheetDrag(dialog: HTMLDialogElement, slide: Slide) {
  const phoneQuery = matchMedia("(max-width: 640px)");
  // the drag under way: its pointer, where it started, the sheet's height, how far down it is,
  // whether it moved past the slop, and the finger's speed with its last position and time
  let drag: {
    pointerId: number;
    startY: number;
    height: number;
    distance: number;
    moved: boolean;
    velocity: number;
    lastY: number;
    lastTime: number;
  } | null = null;
  dialog.addEventListener("pointerdown", (e) => {
    const target = e.target as Element;
    const header = target.closest?.(".settings-sheet__header");
    if (drag || !header || target.closest("button,a,input,select") || !phoneQuery.matches) return;
    if (slide.leaving || !dialog.classList.contains("is-shown") || !e.isPrimary || e.button) return;
    try {
      header.setPointerCapture(e.pointerId);
    } catch {} // a pointer that is already gone: the drag ends on its own pointerup anyway
    drag = {
      pointerId: e.pointerId,
      startY: e.clientY,
      height: dialog.offsetHeight,
      distance: 0,
      moved: false,
      velocity: 0,
      lastY: e.clientY,
      lastTime: e.timeStamp,
    };
  });
  dialog.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const distance = Math.max(0, e.clientY - drag.startY);
    // a few px of slop, so a tap on the title stays a tap
    if (!drag.moved && distance < 5) return;
    drag.moved = true;
    const elapsed = e.timeStamp - drag.lastTime;
    if (elapsed > 0)
      drag.velocity = 0.6 * ((e.clientY - drag.lastY) / elapsed) + 0.4 * drag.velocity;
    drag.lastY = e.clientY;
    drag.lastTime = e.timeStamp;
    drag.distance = distance;
    dialog.style.transition = "none";
    dialog.style.translate = `0 ${distance}px`;
  });
  const drop = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { moved, distance, height, velocity, lastTime } = drag;
    drag = null;
    if (!moved) return;
    // a flick: still moving down fast when let go (a pause before letting go is no flick)
    const flick =
      e.type === "pointerup" && velocity > 0.5 && e.timeStamp - lastTime < 80 && distance > 12;
    if (distance > height / 4 || flick) return slide.leave(true);
    // back up: quickly, eased out; at once with reduced motion
    dialog.style.transition = slide.reducedMotion.matches
      ? "none"
      : "translate .2s ease-out, transform .3s cubic-bezier(.32,.72,0,1)";
    dialog.style.translate = "";
    const slideCountAtDrop = slide.count;
    setTimeout(() => {
      if (slideCountAtDrop === slide.count && !slide.leaving) dialog.style.transition = "";
    }, 240);
  };
  dialog.addEventListener("pointerup", drop);
  dialog.addEventListener("pointercancel", drop);
}
