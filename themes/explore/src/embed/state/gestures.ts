// Who has the wheel and the fingers over a frame: the page around it, which somebody scrolls, or the stage. The
// wheel is the page's until somebody has pressed into the frame, and until the mouse has left it again. One finger
// is the page's too, but for turning a model sideways; two are the stage's. A stage that fills the screen, or a page
// of its own, has all of them.

/** what somebody has to do for the stage to follow */
export type Hint = "wheel" | "fingers";

interface Options {
  /** what one finger does on the stage (lib/embed-view) */
  oneFinger: "turn" | "nothing";
  /** somebody tried what is the page's */
  onRefused(hint: Hint): void;
}

/** a finger that moved less than so many pixels has not tried anything yet */
const TRIED = 12;

export function shareGestures(stage: HTMLElement, { oneFinger, onRefused }: Options) {
  const isAlone = window.parent === window;
  const hasAll = () => isAlone || document.fullscreenElement !== null;
  let isPressed = false;
  /** where the fingers came down */
  const fingers = new Map<number, { x: number; y: number }>();

  // before the stage itself hears of anything
  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => stage.addEventListener(name, handler, { capture: true, passive: false });

  /** the browser scrolls the page with what is left to it here */
  function leaveTouch() {
    const left = oneFinger === "turn" ? "pan-y" : "pan-x pan-y";
    stage.style.touchAction = hasAll() ? "none" : left;
  }

  leaveTouch();
  document.addEventListener("fullscreenchange", leaveTouch);

  listen("wheel", (e) => {
    if (!isPressed && !hasAll()) {
      e.stopPropagation();
      onRefused("wheel");
    }
  });
  document.documentElement.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType === "mouse") {
      isPressed = false;
    }
  });
  window.addEventListener("blur", () => {
    isPressed = false;
  });

  listen("pointerdown", ({ pointerType, pointerId, clientX: x, clientY: y }) => {
    if (pointerType === "touch") {
      fingers.set(pointerId, { x, y });
    } else {
      isPressed = true;
    }
  });
  listen("pointermove", (e) => {
    const start = fingers.get(e.pointerId);
    if (!start || fingers.size > 1 || oneFinger === "turn" || hasAll()) {
      return;
    }
    e.stopPropagation();
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > TRIED) {
      onRefused("fingers");
    }
  });
  listen("pointerup", ({ pointerId }) => fingers.delete(pointerId));
  listen("pointercancel", ({ pointerId }) => {
    // the browser took the finger to scroll the page
    if (fingers.delete(pointerId) && fingers.size === 0 && oneFinger === "nothing") {
      onRefused("fingers");
    }
  });

  // two fingers would scroll the page as well
  const keepTwo = (e: TouchEvent) => {
    if (e.touches.length > 1 && e.cancelable) {
      e.preventDefault();
    }
  };
  listen("touchstart", keepTwo);
  listen("touchmove", keepTwo);
}
