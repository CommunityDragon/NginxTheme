// The mouse, a finger and the keys on the stage of a given picture: they draw its frame, move it, and pull at its
// corners.
import {
  type Corner,
  drawn,
  type Frame,
  grown,
  isWhole,
  leastOf,
  moved,
  type Place,
  type Point,
  type Size,
  stretched,
  WHOLE,
} from "./frame.ts";

/** px that a finger may tremble before it draws */
const TREMBLE = 5;
/** the share of the picture that a press of a key moves the frame by */
const KEY_STEP = 0.02;

const ARROWS = new Map<string, Point>([
  ["ArrowLeft", { x: -KEY_STEP, y: 0 }],
  ["ArrowRight", { x: KEY_STEP, y: 0 }],
  ["ArrowUp", { x: 0, y: -KEY_STEP }],
  ["ArrowDown", { x: 0, y: KEY_STEP }],
]);

/** where the stage has the picture, and the frame on it */
export interface Scene {
  /** the picture on the stage, in px */
  place: Place;
  /** in its own points */
  picture: Size;
  frame: Frame;
}

/** what a pointer does that went down there: from its place now to the frame */
export type Drag = (at: Point) => Frame | undefined;

/** where on the picture it is, in shares of it; `at` is on the stage in px */
export const shareAt = ({ place }: Scene, at: Point): Point => ({
  x: (at.x - place.x) / place.width,
  y: (at.y - place.y) / place.height,
});

const cornerOf = ({ x, y, width, height }: Frame, corner: Corner): Point => ({
  x: corner.endsWith("w") ? x : x + width,
  y: corner.startsWith("n") ? y : y + height,
});

const isIn = ({ x, y, width, height }: Frame, at: Point) =>
  at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height;

/** `corner` is the one that is held. In the frame it moves, everywhere else a new one is drawn */
export function startDrag(scene: Scene, from: Point, corner?: Corner): Drag {
  const { frame, picture } = scene;
  const least = leastOf(picture);
  const start = shareAt(scene, from);
  const isMoving = !isWhole(frame) && isIn(frame, start);
  let isFar = false;

  return (at) => {
    isFar ||= Math.hypot(at.x - from.x, at.y - from.y) > TREMBLE;
    const now = shareAt(scene, at);
    if (!isFar) {
      return undefined;
    }
    if (corner) {
      // it is seldom held in its very middle
      const held = cornerOf(frame, corner);
      const to = { x: held.x + now.x - start.x, y: held.y + now.y - start.y };
      return stretched(frame, to, { corner, least });
    }
    return isMoving
      ? moved(frame, { x: now.x - start.x, y: now.y - start.y })
      : drawn(start, now, least);
  };
}

/** The frame after a key: the arrows move it, with Shift they make it larger or smaller, Escape takes the whole
 *  picture. Undefined for any other key */
export function frameAfterKey(
  { key, shiftKey }: Pick<KeyboardEvent, "key" | "shiftKey">,
  { frame, picture }: Pick<Scene, "frame" | "picture">,
): Frame | undefined {
  const step = ARROWS.get(key);
  if (step) {
    return shiftKey ? grown(frame, step, leastOf(picture)) : moved(frame, step);
  }
  return key === "Escape" && !isWhole(frame) ? WHOLE : undefined;
}
