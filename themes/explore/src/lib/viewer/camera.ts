// The camera: it circles a point of the model. Drag turns it, the wheel or two fingers zoom, two
// fingers (or the right button) move the point, arrows and + - do the same from the keyboard.

import { axes, type View, viewFrom } from "../scene/view.ts";
import type { Bounds } from "./bounds.ts";

/** the height of what the camera sees, in radians */
const ANGLE = 0.6;
/** how much larger than the model the view is */
const MARGIN = 1.2;
/** radians a pixel of drag turns */
const TURN_SPEED = 0.008;
const KEY_STEP = 0.15;
const ZOOM_SPEED = 0.0015;
const KEY_ZOOM = 1.15;
/** straight up or down flips the view over: it stops just before */
const MAX_TILT = 1.45;

/** how a model is looked at when it opens, in radians: how far from its side, and from above */
export interface Angles {
  turn: number;
  tilt: number;
}

/** a little of each */
const START: Angles = { turn: 0.4, tilt: 0.12 };

export interface Camera {
  /** looks at the whole of the model, from the front unless `start` says otherwise */
  frame(bounds: Bounds, start?: Angles): void;
  look(aspect: number): View;
}

/** the camera of a canvas; `onMove` runs after every change */
export function createCamera(canvas: HTMLElement, onMove: () => void, signal: AbortSignal): Camera {
  let start = START;
  let { turn, tilt } = start;
  let distance = 5;
  let framed = 5;
  let target = [0, 0, 0];
  let home = target;

  /** the fingers (or the mouse) on the canvas */
  const pointers = new Map<number, { x: number; y: number }>();
  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => canvas.addEventListener(name, handler, { signal, passive: false });

  const zoom = (factor: number) => {
    distance = Math.min(framed * 3, Math.max(framed / 12, distance * factor));
    onMove();
  };
  const rotate = (x: number, y: number) => {
    turn -= x;
    tilt = Math.min(MAX_TILT, Math.max(-MAX_TILT, tilt + y));
    onMove();
  };
  /** moves the point it circles by so many pixels of the canvas */
  const slide = (x: number, y: number) => {
    const scale = (2 * distance * Math.tan(ANGLE / 2)) / canvas.clientHeight;
    const [right, up] = axes(turn, tilt);
    target = target.map((value, k) => value + (up[k] * y - right[k] * x) * scale);
    onMove();
  };
  const reset = () => {
    ({ turn, tilt } = start);
    distance = framed;
    target = home;
    onMove();
  };

  listen("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  listen("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (last === undefined) {
      return;
    }
    const now = { x: e.clientX, y: e.clientY };
    const [x, y] = [now.x - last.x, now.y - last.y];
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, now);
    if (other) {
      zoom(distanceOf(last, other) / Math.max(1, distanceOf(now, other)));
      slide(x / 2, y / 2);
    } else if (e.buttons === 2 || e.shiftKey) {
      slide(x, y);
    } else {
      rotate(x * TURN_SPEED, y * TURN_SPEED);
    }
  });
  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  listen("pointerup", release);
  listen("pointercancel", release);
  listen("contextmenu", (e) => e.preventDefault());
  listen("dblclick", reset);
  listen("wheel", (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * ZOOM_SPEED * (e.deltaMode === 1 ? 20 : 1)));
  });
  listen("keydown", (e) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => rotate(-KEY_STEP, 0),
      ArrowRight: () => rotate(KEY_STEP, 0),
      ArrowUp: () => rotate(0, KEY_STEP),
      ArrowDown: () => rotate(0, -KEY_STEP),
      "+": () => zoom(1 / KEY_ZOOM),
      "=": () => zoom(1 / KEY_ZOOM),
      "-": () => zoom(KEY_ZOOM),
      "0": reset,
    };
    const action = actions[e.key];
    if (action && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      action();
    }
  });

  return {
    frame({ low, high }, angles = START) {
      start = angles;
      home = low.map((value, k) => (value + high[k]) / 2);
      const half = low.map((value, k) => (high[k] - value) / 2);
      framed = fitDistance(half, start.turn, canvas.clientWidth / Math.max(1, canvas.clientHeight));
      reset();
    },
    look(aspect) {
      return viewFrom({ target, turn, tilt, distance, angle: ANGLE, aspect });
    },
  };
}

/** how far away a box fits, in height and in width, as the view opens; `half` is half its size */
function fitDistance([x, y, z]: number[], turn: number, aspect: number) {
  const [sin, cos] = [Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn))];
  const wide = x * cos + z * sin;
  const deep = x * sin + z * cos;
  // what is nearer than the middle looks larger: the distance counts from the front of the box
  return (Math.max(y, wide / aspect) * MARGIN) / Math.tan(ANGLE / 2) + deep;
}

const distanceOf = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.hypot(from.x - to.x, from.y - to.y);
