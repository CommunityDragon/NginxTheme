// Moving over a drawn screen and zooming in: a finger or the mouse moves it, two fingers and the wheel zoom, and the
// keys do both. While it moves, only the canvas is shifted; it is drawn again, sharp, when that is over.
import type { Camera } from "./painter.ts";
import type { Box } from "./plan.ts";

/** in points of the page */
export interface Size {
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

/** how much of the stage stays free around what it shows */
const MARGIN = 0.04;
/** a tiny screen is not blown up to more than this */
const MOST_AT_START = 3;
const MOST = 12;
/** how far it zooms out from where everything of it is to be seen */
const LEAST_SHARE = 0.6;

const KEY_STEP = 40;
export const ZOOM_STEP = 1.4;
const WHEEL_SPEED = 0.0015;
const LINE_HEIGHT = 20;
/** the wheel has no end that anybody says: so long without it is one */
const WHEEL_REST_MS = 140;
/** a finger that moves less is a tap */
const TAP = 6;

/** where a box is in the middle of the stage, as large as it fits */
export function cameraFor(
  { x, y, w, h }: Box,
  { width, height }: Size,
  most = MOST_AT_START,
): Camera {
  const room = 1 - 2 * MARGIN;
  const scale = Math.min(most, (width * room) / Math.max(1, w), (height * room) / Math.max(1, h));
  return { scale, x: width / 2 - (x + w / 2) * scale, y: height / 2 - (y + h / 2) * scale };
}

/** larger or smaller, with the same thing under the point */
export function zoomed(
  { x, y, scale }: Camera,
  factor: number,
  at: Point,
  limits: [number, number],
) {
  const next = Math.min(limits[1], Math.max(limits[0], scale * factor));
  const share = next / scale;
  return { scale: next, x: at.x - (at.x - x) * share, y: at.y - (at.y - y) * share };
}

/** a camera that keeps some of the box on the stage */
export function kept(camera: Camera, box: Box, { width, height }: Size): Camera {
  const { scale } = camera;
  const [halfWidth, halfHeight] = [width / 2, height / 2];
  const within = (value: number, start: number, length: number, half: number) =>
    Math.min(half - start * scale, Math.max(half - (start + length) * scale, value));
  return {
    scale,
    x: within(camera.x, box.x, box.w, halfWidth),
    y: within(camera.y, box.y, box.h, halfHeight),
  };
}

export interface PanZoomOptions {
  /** the whole of the screen */
  whole: () => Box;
  size: () => Size;
  camera: () => Camera;
  /** while something moves; `isOver` once it is at rest */
  onMove: (camera: Camera, isOver: boolean) => void;
  onHover: (at: Point | undefined) => void;
  /** the pointer went down, or was let go; `isTap` when it did not move in between */
  onPress: (at: Point) => void;
  onRelease: (at: Point, isTap: boolean) => void;
  /** back to where it was at first */
  onReset: () => void;
}

/** listens to the stage until the page has `ended` */
export function watchPanZoom(stage: HTMLElement, options: PanZoomOptions, ended: AbortSignal) {
  const { whole, size, camera, onMove, onHover, onPress, onRelease, onReset } = options;
  const fingers = new Map<number, Point>();
  let travelled = 0;
  let resting = 0;
  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handler: (event: HTMLElementEventMap[Name]) => void,
  ) => stage.addEventListener(name, handler, { signal: ended, passive: false });

  const pointOf = ({ clientX, clientY }: MouseEvent): Point => {
    const { left, top } = stage.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };
  const limits = (): [number, number] => [cameraFor(whole(), size()).scale * LEAST_SHARE, MOST];
  const go = (to: Camera, isOver: boolean) => onMove(kept(to, whole(), size()), isOver);
  const shift = (x: number, y: number, isOver: boolean) => {
    const now = camera();
    go({ ...now, x: now.x + x, y: now.y + y }, isOver);
  };
  const zoomBy = (factor: number, at?: Point, isOver = true) => {
    const { width, height } = size();
    go(zoomed(camera(), factor, at ?? { x: width / 2, y: height / 2 }, limits()), isOver);
  };

  listen("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    stage.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, pointOf(event));
    if (fingers.size === 1) {
      travelled = 0;
      onPress(pointOf(event));
    } else {
      travelled = TAP + 1;
    }
  });
  listen("pointermove", (event) => {
    const now = pointOf(event);
    const last = fingers.get(event.pointerId);
    if (!last) {
      onHover(event.pointerType === "touch" ? undefined : now);
      return;
    }
    const [x, y] = [now.x - last.x, now.y - last.y];
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    travelled += Math.hypot(x, y);
    if (travelled <= TAP) {
      return; // a finger is never quite still
    }

    fingers.set(event.pointerId, now);
    if (other) {
      const factor = distanceOf(now, other) / Math.max(1, distanceOf(last, other));
      zoomBy(factor, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, false);
      shift(x / 2, y / 2, false);
    } else {
      onHover(undefined);
      shift(x, y, false);
    }
  });

  const release = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId) || fingers.size > 0) {
      return;
    }
    const isTap = event.type === "pointerup" && travelled <= TAP;
    onRelease(pointOf(event), isTap);
    if (!isTap) {
      onMove(camera(), true);
    }
  };
  listen("pointerup", release);
  listen("pointercancel", release);
  listen("pointerleave", () => onHover(undefined));

  listen("wheel", (event) => {
    event.preventDefault();
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_HEIGHT : 1;
    zoomBy(Math.exp(-event.deltaY * WHEEL_SPEED * lines), pointOf(event), false);
    window.clearTimeout(resting);
    resting = window.setTimeout(() => onMove(camera(), true), WHEEL_REST_MS);
  });
  // two fingers zoom the screen and not the page
  listen("touchmove", (event) => {
    if (event.touches.length > 1 && event.cancelable) {
      event.preventDefault();
    }
  });
  listen("keydown", (event) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => shift(KEY_STEP, 0, true),
      ArrowRight: () => shift(-KEY_STEP, 0, true),
      ArrowUp: () => shift(0, KEY_STEP, true),
      ArrowDown: () => shift(0, -KEY_STEP, true),
      "+": () => zoomBy(ZOOM_STEP),
      "=": () => zoomBy(ZOOM_STEP),
      "-": () => zoomBy(1 / ZOOM_STEP),
      "0": onReset,
    };
    const action = actions[event.key];
    if (action && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      action();
    }
  });
  ended.addEventListener("abort", () => window.clearTimeout(resting));

  return { zoomBy };
}

const distanceOf = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);
