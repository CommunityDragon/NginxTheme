// Who has the wheel and the fingers over a stage that lies in a page which somebody scrolls, a frame on another site
// (src/embed) or a small map in the details panel of a phone. The wheel is the page's until somebody has pressed into
// the frame, and until the mouse has left it again. One finger is the page's too, but for turning a model sideways; two
// are the stage's. A stage that fills the screen, or a page of its own, has all of them.

/** what somebody has to do for the stage to follow */
export type Hint = "wheel" | "fingers";

interface Options {
  /** what one finger does on the stage (lib/embed-view) */
  oneFinger: "turn" | "nothing";
  /** there is no page to scroll */
  isAlone?: boolean;
  /** somebody tried what is the page's */
  onRefused?(hint: Hint): void;
  /** the stage is gone */
  signal?: AbortSignal;
}

/** a finger that moved less than so many pixels has not tried anything yet */
const TRIED = 12;

export function shareGestures(stage: HTMLElement, options: Options) {
  const { oneFinger, isAlone = false, onRefused, signal } = options;
  const hasAll = () => isAlone || document.fullscreenElement !== null;
  let isPressed = false;
  /** where the fingers came down */
  const fingers = new Map<number, { x: number; y: number }>();

  // before the stage itself hears of anything
  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => stage.addEventListener(name, handler, { capture: true, passive: false, signal });

  /** the browser scrolls the page with what is left to it here */
  function leaveTouch() {
    const left = oneFinger === "turn" ? "pan-y" : "pan-x pan-y";
    stage.style.touchAction = hasAll() ? "none" : left;
  }

  leaveTouch();
  document.addEventListener("fullscreenchange", leaveTouch, { signal });

  listen("wheel", (e) => {
    if (!isPressed && !hasAll()) {
      e.stopPropagation();
      onRefused?.("wheel");
    }
  });
  const forget = () => {
    isPressed = false;
  };
  document.documentElement.addEventListener(
    "pointerleave",
    ({ pointerType }) => pointerType === "mouse" && forget(),
    { signal },
  );
  window.addEventListener("blur", forget, { signal });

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
      onRefused?.("fingers");
    }
  });
  listen("pointerup", ({ pointerId }) => fingers.delete(pointerId));
  listen("pointercancel", ({ pointerId }) => {
    // the browser took the finger to scroll the page
    if (fingers.delete(pointerId) && fingers.size === 0 && oneFinger === "nothing") {
      onRefused?.("fingers");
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
