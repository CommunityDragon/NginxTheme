// Phones: the bar of a sheet (components/Tearsheet), grabber included, drags it down. It follows the finger;
// let go short of closing, it springs back. The bar captures the pointer, so the click that ends a drag never
// lands on the dialog, which would close it.

/** a sheet drags up to this width */
const PHONE = matchMedia("(max-width: 640px)");
const CALM = matchMedia("(prefers-reduced-motion: reduce)");
/** a few px of slop, so a tap on the title stays a tap */
const SLOP = 5;
/** the finger's speed is smoothed: the newest move's weight, and the speed so far's */
const NEW_SPEED_WEIGHT = 0.6;
const OLD_SPEED_WEIGHT = 0.4;
/** a flick: faster than this (px/ms) when let go... */
const FLICK_SPEED = 0.5;
/** ...within this of the last move (a pause before letting go is no flick)... */
const FLICK_PAUSE_MAX_MS = 80;
/** ...and further down than this (px) */
const FLICK_DISTANCE_MIN = 12;
const SPRING_BACK_MS = 240;

/** the drag under way */
interface Drag {
  pointerId: number;
  /** where it started (clientY) */
  startY: number;
  /** how far down the sheet is (px) */
  distance: number;
  /** the finger's speed (px/ms, down is positive) */
  velocity: number;
  lastY: number;
  lastTime: number;
}

/** whether what was pressed is the bare bar of this sheet, not that of one over it, and none of its buttons */
const isBar = (target: Element, sheet: HTMLDialogElement) =>
  target.closest(".tearsheet__bar")?.parentElement === sheet &&
  !target.closest("button,a,input,select");

/** `close` runs when the sheet was pulled past a quarter of its height, or flicked down: it leaves from there */
export function createSheetDrag(sheet: HTMLDialogElement, close: () => void, signal: AbortSignal) {
  let drag: Drag | undefined;

  sheet.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target as Element;
      if (
        drag ||
        !PHONE.matches ||
        !event.isPrimary ||
        event.button !== 0 ||
        !isBar(target, sheet)
      ) {
        return;
      }
      target.closest(".tearsheet__bar")?.setPointerCapture(event.pointerId);
      drag = {
        pointerId: event.pointerId,
        startY: event.clientY,
        distance: 0,
        velocity: 0,
        lastY: event.clientY,
        lastTime: event.timeStamp,
      };
    },
    { signal },
  );

  sheet.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerId !== drag?.pointerId) {
        return;
      }
      const distance = Math.max(0, event.clientY - drag.startY);
      if (drag.distance === 0 && distance < SLOP) {
        return;
      }
      const elapsed = event.timeStamp - drag.lastTime;
      if (elapsed > 0) {
        const speed = (event.clientY - drag.lastY) / elapsed;
        drag.velocity = NEW_SPEED_WEIGHT * speed + OLD_SPEED_WEIGHT * drag.velocity;
      }
      Object.assign(drag, { distance, lastY: event.clientY, lastTime: event.timeStamp });
      sheet.style.translate = `0 ${distance}px`;
    },
    { signal },
  );

  function drop(event: PointerEvent) {
    if (event.pointerId !== drag?.pointerId) {
      return;
    }
    const { distance, velocity, lastTime } = drag;
    drag = undefined;

    const isFlick =
      event.type === "pointerup" &&
      velocity > FLICK_SPEED &&
      event.timeStamp - lastTime < FLICK_PAUSE_MAX_MS &&
      distance > FLICK_DISTANCE_MIN;

    if (distance > sheet.offsetHeight / 4 || isFlick) {
      close();
    } else if (distance > 0 && !CALM.matches) {
      sheet.animate([{ translate: `0 ${distance}px` }, { translate: "0 0" }], {
        duration: SPRING_BACK_MS,
        easing: "ease-out",
      });
      sheet.style.translate = "";
    } else {
      sheet.style.translate = "";
    }
  }
  sheet.addEventListener("pointerup", drop, { signal });
  sheet.addEventListener("pointercancel", drop, { signal });
  // it opens again where it belongs
  sheet.addEventListener("close", () => sheet.style.removeProperty("translate"), { signal });
}
