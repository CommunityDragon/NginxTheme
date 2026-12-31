// The camera: it circles a point of the model. Drag turns it, the wheel or two fingers zoom, two
// fingers (or the right button) move the point, arrows and + - do the same from the keyboard.

import { axes, type Shot, type View, viewFrom } from "../scene/view.ts";
import type { Bounds } from "./bounds.ts";

/** how a model is seen */
interface Lens {
  /** the height of what the camera sees, in radians */
  angle: number;
  /** how much larger than the model the view is */
  margin: number;
  /** how far it turns to each side and tilts from where it starts, in radians */
  most: number;
}

const ROUND: Lens = { angle: 0.6, margin: 1.2, most: Number.POSITIVE_INFINITY };
/** from so far away that nothing looks nearer than the rest, and never from behind */
const FLAT: Lens = { angle: 0.12, margin: 1.02, most: 0.7 };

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

/** where a model is looked at from when it opens */
export interface Outset extends Angles {
  /** it has a front and nothing behind it, such as a game board: it fills the view, and tilts but does not
   *  turn round */
  isFlat?: boolean;
}

/** a little of each */
const START: Outset = { turn: 0.4, tilt: 0.12 };

/** where the camera is: the point it circles, and how far away from it */
export interface Spot extends Angles {
  target: number[];
  distance: number;
}

/** something to look at that says itself how, such as a stage that was made to be seen from the front */
export interface Setting {
  /** where the camera is when it opens */
  start: Spot;
  /** the height of what it sees, in radians, on a picture that is so wide for its height */
  angle: (aspect: number) => number;
  /** how far it turns to each side of its start, in radians */
  turns: number;
  /** from how far below to how far above */
  tilts: [number, number];
  /** the nearest and the farthest that it goes */
  distances: [number, number];
  /** how far the point it circles may go from where it is at the start, along x, y and z */
  room: number[];
  /** the nearest and the farthest that it sees */
  near?: number;
  far?: number;
}

export interface Camera {
  /** looks at the whole of the model, from the front unless `start` says otherwise */
  frame(bounds: Bounds, start?: Outset): void;
  /** looks at something from its start, or from another spot */
  open(setting: Setting, spot?: Spot): void;
  /** goes to a spot, as far as it may */
  go(spot: Partial<Spot>): void;
  /** back to the start */
  reset(): void;
  zoom(factor: number): void;
  /** circles its point by so many radians; false where it goes no further that way */
  turnBy(angle: number): boolean;
  /** where it is; undefined while it is at the start */
  spot(): Spot | undefined;
  /** somebody went closer, or looks past the middle: what is outside the canvas is not meant to be seen */
  isClose(): boolean;
  shot(aspect: number): Shot;
  look(aspect: number): View;
}

/** goes anywhere */
const FREE = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];

/** the camera of a canvas; `onMove` runs after every change */
export function createCamera(canvas: HTMLElement, onMove: () => void, signal: AbortSignal): Camera {
  let setting = settingOf({ target: [0, 0, 0], distance: 5, ...START }, ROUND);
  let now = setting.start;

  /** the fingers (or the mouse) on the canvas */
  const pointers = new Map<number, { x: number; y: number }>();
  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (e: HTMLElementEventMap[Name]) => void,
  ) => canvas.addEventListener(name, handler, { signal, passive: false });

  /** goes there, as far as it may */
  const go = (spot: Partial<Spot>) => {
    const { start, turns, tilts, distances, room } = setting;
    const { target, turn, tilt, distance } = { ...now, ...spot };
    now = {
      target: target.map((value, k) =>
        within(value, start.target[k] - room[k], start.target[k] + room[k]),
      ),
      turn: within(turn, start.turn - turns, start.turn + turns),
      tilt: within(tilt, ...tilts),
      distance: within(distance, ...distances),
    };
    onMove();
  };

  const zoom = (factor: number) => go({ distance: now.distance * factor });
  const rotate = (x: number, y: number) => go({ turn: now.turn - x, tilt: now.tilt + y });
  /** moves the point it circles by so many pixels of the canvas */
  const slide = (x: number, y: number) => {
    const { clientWidth, clientHeight } = canvas;
    const { target, turn, tilt, distance } = now;
    const angle = setting.angle(clientWidth / Math.max(1, clientHeight));
    const scale = (2 * distance * Math.tan(angle / 2)) / clientHeight;
    const [right, up] = axes(turn, tilt);
    go({ target: target.map((value, k) => value + (up[k] * y - right[k] * x) * scale) });
  };
  const reset = () => go(setting.start);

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

  const shot = (aspect: number): Shot => {
    const { angle, near, far } = setting;
    return { ...now, angle: angle(aspect), aspect, near, far };
  };

  const open = (on: Setting, spot = on.start) => {
    setting = on;
    go(spot);
  };

  return {
    frame({ low, high }, start = START) {
      const { turn, tilt, isFlat } = start;
      const lens = isFlat ? FLAT : ROUND;
      const target = low.map((value, k) => (value + high[k]) / 2);
      const half = low.map((value, k) => (high[k] - value) / 2);
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const distance = fitDistance(half, turn, aspect, lens);
      open(settingOf({ target, turn, tilt, distance }, lens));
    },
    open,
    go,
    reset,
    zoom,
    turnBy(angle) {
      const { turn } = now;
      go({ turn: turn + angle });
      return now.turn !== turn;
    },
    spot: () => (isSame(now, setting.start) ? undefined : now),
    isClose: () =>
      now.distance < setting.start.distance ||
      now.target.some((value, k) => value !== setting.start.target[k]),
    shot,
    look: (aspect) => viewFrom(shot(aspect)),
  };
}

/** a model may be looked at from everywhere, and its point may go anywhere */
const settingOf = (start: Spot, { angle, most }: Lens): Setting => ({
  start,
  angle: () => angle,
  turns: most,
  tilts: [Math.max(-MAX_TILT, start.tilt - most), Math.min(MAX_TILT, start.tilt + most)],
  distances: [start.distance / 12, start.distance * 3],
  room: FREE,
});

const isSame = (one: Spot, other: Spot) =>
  one.turn === other.turn &&
  one.tilt === other.tilt &&
  one.distance === other.distance &&
  one.target.every((value, k) => value === other.target[k]);

/** how far away a box fits, in height and in width, as the view opens; `half` is half its size */
function fitDistance([x, y, z]: number[], turn: number, aspect: number, { angle, margin }: Lens) {
  const [sin, cos] = [Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn))];
  const wide = x * cos + z * sin;
  const deep = x * sin + z * cos;
  // what is nearer than the middle looks larger: the distance counts from the front of the box
  return (Math.max(y, wide / aspect) * margin) / Math.tan(angle / 2) + deep;
}

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const distanceOf = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.hypot(from.x - to.x, from.y - to.y);
