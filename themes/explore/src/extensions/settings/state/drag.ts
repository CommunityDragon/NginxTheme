// Phones (bottom sheet): the header, grabber included, drags the sheet down. It follows the finger
// (translate, which nothing transitions while dragging); let go short of closing, it springs back.
// The header captures the pointer, so the click that ends a drag never lands on the dialog (close).
import type { Slide } from "./slide";

/** the sheet is a bottom sheet (and drags) up to this width */
const PHONE_QUERY = "(max-width: 640px)";
/** a few px of slop, so a tap on the title stays a tap */
const DRAG_SLOP = 5;
/** the finger's speed is smoothed: the newest move's weight, and the speed so far's */
const NEW_SPEED_WEIGHT = 0.6;
const OLD_SPEED_WEIGHT = 0.4;
/** a flick: faster than this (px/ms) when let go... */
const FLICK_SPEED = 0.5;
/** ...within this of the last move (a pause before letting go is no flick)... */
const FLICK_PAUSE_MAX_MS = 80;
/** ...and further down than this (px) */
const FLICK_DISTANCE_MIN = 12;
/** back up: quickly, eased out */
const SPRING_BACK = "translate .2s ease-out, transform .3s cubic-bezier(.32,.72,0,1)";
/** the spring back is over after this */
const SPRING_BACK_MS = 240;

/** the drag under way */
interface Drag {
  pointerId: number;
  /** where it started (clientY) */
  startY: number;
  /** the sheet's height */
  height: number;
  /** how far down it is (px) */
  distance: number;
  /** whether it moved past the slop */
  moved: boolean;
  /** the finger's speed (px/ms, down is positive) */
  velocity: number;
  /** the finger's last position and time */
  lastY: number;
  lastTime: number;
}

/** the dragged sheet and its drag, shared by the listeners */
interface Sheet {
  dialog: HTMLDialogElement;
  slide: Slide;
  phoneQuery: MediaQueryList;
  drag: Drag | null;
}

/** registers the dialog's pointer listeners */
export function sheetDrag(dialog: HTMLDialogElement, slide: Slide) {
  const sheet: Sheet = { dialog, slide, phoneQuery: matchMedia(PHONE_QUERY), drag: null };
  dialog.addEventListener("pointerdown", (e) => startDrag(sheet, e));
  dialog.addEventListener("pointermove", (e) => followFinger(sheet, e));
  const drop = (e: PointerEvent) => dropSheet(sheet, e);
  dialog.addEventListener("pointerup", drop);
  dialog.addEventListener("pointercancel", drop);
}

/** a press that can drag the sheet captures the pointer and starts the drag */
function startDrag(sheet: Sheet, e: PointerEvent) {
  const header = draggableHeader(sheet, e);
  if (!header) {
    return;
  }

  try {
    header.setPointerCapture(e.pointerId);
  } catch {} // a pointer that is already gone: the drag ends on its own pointerup anyway
  sheet.drag = {
    pointerId: e.pointerId,
    startY: e.clientY,
    height: sheet.dialog.offsetHeight,
    distance: 0,
    moved: false,
    velocity: 0,
    lastY: e.clientY,
    lastTime: e.timeStamp,
  };
}

/** the header pressed, if the press can drag: a primary press on its bare surface (no control),
 *  on a phone, with no drag under way and the sheet shown and not sliding out */
function draggableHeader({ dialog, slide, phoneQuery, drag }: Sheet, e: PointerEvent) {
  const target = e.target as Element;
  const header = target.closest?.(".settings-sheet__header");
  if (!header || target.closest("button,a,input,select")) {
    return null;
  }

  const isFree = drag === null && phoneQuery.matches;
  const isSheetStill = slide.leaving === 0 && dialog.classList.contains("is-shown");
  const isPrimaryPress = e.isPrimary && e.button === 0;
  return isFree && isSheetStill && isPrimaryPress ? header : null;
}

/** past the slop, the sheet follows the finger down, and the drag keeps the finger's speed */
function followFinger({ dialog, drag }: Sheet, e: PointerEvent) {
  if (!drag || e.pointerId !== drag.pointerId) {
    return;
  }
  const distance = Math.max(0, e.clientY - drag.startY);
  if (!drag.moved && distance < DRAG_SLOP) {
    return;
  }

  drag.moved = true;
  const elapsed = e.timeStamp - drag.lastTime;
  if (elapsed > 0) {
    const speed = (e.clientY - drag.lastY) / elapsed;
    drag.velocity = NEW_SPEED_WEIGHT * speed + OLD_SPEED_WEIGHT * drag.velocity;
  }
  drag.lastY = e.clientY;
  drag.lastTime = e.timeStamp;
  drag.distance = distance;
  dialog.style.transition = "none";
  dialog.style.translate = `0 ${distance}px`;
}

/** let go: past a quarter of the sheet's height, or flicked down, it slides out; else it springs
 *  back */
function dropSheet(sheet: Sheet, e: PointerEvent) {
  const { drag } = sheet;
  if (!drag || e.pointerId !== drag.pointerId) {
    return;
  }
  const { moved, distance, height, velocity, lastTime } = drag;
  sheet.drag = null;
  if (!moved) {
    return;
  }

  const isFlick =
    e.type === "pointerup" &&
    velocity > FLICK_SPEED &&
    e.timeStamp - lastTime < FLICK_PAUSE_MAX_MS &&
    distance > FLICK_DISTANCE_MIN;
  if (distance > height / 4 || isFlick) {
    sheet.slide.leave(true);
    return;
  }
  springBack(sheet);
}

/** the sheet springs back up; at once with reduced motion */
function springBack({ dialog, slide }: Sheet) {
  dialog.style.transition = slide.reducedMotion.matches ? "none" : SPRING_BACK;
  dialog.style.translate = "";
  const slideCountAtDrop = slide.count;
  setTimeout(() => {
    if (slideCountAtDrop === slide.count && slide.leaving === 0) {
      dialog.style.transition = "";
    }
  }, SPRING_BACK_MS);
}
