// ?turn=1: what is on the stage turns slowly until somebody takes hold of it.
import { askFrame, dropFrame } from "../../lib/viewer/frames";

/** radians a second: once round in about 40 seconds */
const SPEED = 0.16;
/** a slow machine turns it later, not further at once */
const LONGEST = 0.1;
/** pixels to the side after which a finger turns it */
const SIDEWAYS = 12;

interface Options {
  isReady(): boolean;
  /** false where it goes no further that way */
  turnBy(angle: number): boolean;
}

export function turnSlowly(stage: HTMLElement, { isReady, turnBy }: Options) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  const taken = new AbortController();
  let way = 1;
  let last = performance.now();
  let next = askFrame(turn);

  function turn(now: number) {
    const passed = Math.min(LONGEST, Math.max(0, now - last) / 1000);
    last = now;
    if (isReady() && !turnBy(way * SPEED * passed)) {
      way = -way;
    }
    next = askFrame(turn);
  }

  function stop() {
    dropFrame(next);
    taken.abort();
  }

  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
    capture = false,
  ) => stage.addEventListener(name, handler, { signal: taken.signal, capture });

  let downAt = 0;
  listen("pointerdown", ({ pointerType, clientX }) => {
    downAt = clientX;
    if (pointerType !== "touch") {
      stop();
    }
  });
  // a finger may only be scrolling the page (gestures.ts)
  listen("pointermove", ({ buttons, clientX }) => {
    if (buttons > 0 && Math.abs(clientX - downAt) > SIDEWAYS) {
      stop();
    }
  });
  listen("wheel", stop);
  // the stage keeps its keys for itself
  listen("keydown", stop, true);
}
