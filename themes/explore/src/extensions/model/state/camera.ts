// The camera: it circles a point of the model. Drag turns it, the wheel or two fingers zoom, two
// fingers (or the right button) move the point, arrows and + - do the same from the keyboard.
import type { Bounds } from "./bounds.ts";
import { type Matrix, multiply, perspective } from "./matrix.ts";

/** the height of what the camera sees, in radians */
const ANGLE = 0.6;
/** how much larger than the model the view is */
const MARGIN = 1.12;
/** radians a pixel of drag turns */
const TURN_SPEED = 0.008;
const KEY_STEP = 0.15;
const ZOOM_SPEED = 0.0015;
const KEY_ZOOM = 1.15;
/** straight up or down flips the view over: it stops just before */
const MAX_TILT = 1.45;
/** the view a model opens with: a little from its side and from above */
const START = { turn: 0.35, tilt: 0.12 };

export interface Camera {
  /** looks at the whole of the model, from the front */
  frame(bounds: Bounds): void;
  /** what turns a point of the model into one of the canvas */
  viewProjection(aspect: number): Matrix;
}

/** the camera of a canvas; `onMove` runs after every change */
export function createCamera(canvas: HTMLElement, onMove: () => void, signal: AbortSignal): Camera {
  let { turn, tilt } = START;
  let distance = 5;
  let framed = 5;
  let target = [0, 0, 0];
  let home = target;
  /** half the model's size */
  let size = { x: 1, y: 1 };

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
    ({ turn, tilt } = START);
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
    frame({ low, high }) {
      home = low.map((value, k) => (value + high[k]) / 2);
      // it turns, so its depth counts as width
      size = {
        x: Math.hypot(high[0] - low[0], high[2] - low[2]) / 2,
        y: (high[1] - low[1]) / 2,
      };
      framed = fitDistance(size, canvas.clientWidth / Math.max(1, canvas.clientHeight));
      reset();
    },
    viewProjection(aspect) {
      const [right, up, back] = axes(turn, tilt);
      const eye = target.map((value, k) => value + back[k] * distance);
      const along = (axis: number[]) => -axis.reduce((sum, value, k) => sum + value * eye[k], 0);
      // biome-ignore format: a matrix, one column a line
      const view = new Float32Array([
        right[0], up[0], back[0], 0,
        right[1], up[1], back[1], 0,
        right[2], up[2], back[2], 0,
        along(right), along(up), along(back), 1,
      ]);
      return multiply(perspective(ANGLE, aspect, distance / 50, distance * 50), view);
    },
  };
}

/** how far away the whole model fits, in height and in width */
function fitDistance(size: { x: number; y: number }, aspect: number) {
  const half = Math.max(size.y, (size.x * 0.8) / aspect) * MARGIN;
  return half / Math.tan(ANGLE / 2) + size.x / 2;
}

const distanceOf = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.hypot(from.x - to.x, from.y - to.y);

/** the camera's right, up and back, for how far it has turned round and tilted over the model */
function axes(turn: number, tilt: number) {
  const [sinTurn, cosTurn, sinTilt, cosTilt] = [
    Math.sin(turn),
    Math.cos(turn),
    Math.sin(tilt),
    Math.cos(tilt),
  ];
  return [
    [cosTurn, 0, -sinTurn],
    [-sinTurn * sinTilt, cosTilt, -cosTurn * sinTilt],
    [sinTurn * cosTilt, sinTilt, cosTurn * cosTilt],
  ];
}
