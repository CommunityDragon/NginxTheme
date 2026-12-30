// Which list of triangles each part of a light model is drawn from: the shortest one that looks the same from where
// the camera is, as far as the machine can draw so many.
import { type Matrix, multiply } from "../scene/matrix.ts";
import { ballSightOf } from "../scene/sight.ts";
import type { View } from "../scene/view.ts";
import { createHeap } from "../tiles/heap.ts";
import type { LightModel } from "./protocol.ts";

/** a place that is not drawn */
export const NONE = -1;
/** What is so many pixels large is always there. Smaller things of a place are left out where the machine has no
 *  time for them: the smallest first */
const NOTICED = 10;

/** a part where it stands; one of a place may stand in many */
export interface Place {
  part: number;
  /** what brings its vertices there; undefined where joints do */
  matrix: Matrix | undefined;
  /** left is right in it */
  isMirrored: boolean;
  /** the box around it, in the viewer's measure; joints may move it out of that */
  low: number[];
  high: number[];
  /** what the errors and the span of its part are times there */
  scale: number;
}

/** what a picture is to be like */
export interface Wanted {
  view: View;
  /** how many pixels the picture is high */
  high: number;
  /** an error of so many pixels does not show */
  error: number;
  /** it may have so many triangles */
  triangles: number;
}

export type Detail = ReturnType<typeof createDetail>;

export function placesOf({ parts, scale }: LightModel): Place[] {
  return parts.flatMap(({ box, copies }, part): Place[] => {
    const [low, high] = [box.slice(0, 3), box.slice(3)];
    if (!copies) {
      return [{ part, matrix: undefined, isMirrored: false, low, high, scale }];
    }
    return copies.map((copy) => {
      const matrix = Float32Array.from(copy);
      const [isMirrored, size] = [volumeOf(matrix) < 0, sizeOf(matrix)];
      return { part, matrix, isMirrored, ...boxIn(matrix, low, high), scale: size };
    });
  });
}

export function createDetail({ parts }: LightModel, places: Place[]) {
  /** for each place the list that it is drawn from, NONE for one that is not in the picture, and how many pixels a
   *  unit covers there */
  const lists = new Int8Array(places.length);
  const pixels = new Float32Array(places.length);
  const worst = createHeap(places.length);
  /** the ball around each place: x, y, z and how far it reaches */
  const balls = Float32Array.from(places.flatMap(ballOf));
  const trianglesIn = (part: number, list: number) => {
    const [, solid, clear] = parts[part].runs[list];
    return (solid + clear) / 3;
  };

  return {
    lists,
    pixels,
    /** Picks the lists for the parts that show; the longest of them. The place that is off by most of all gets a
     *  longer one, until none is off by enough to see. One that is left out is off by all of its size */
    choose(isShown: (part: number) => boolean, { view, high, error, triangles }: Wanted) {
      const isSeen = ballSightOf(view.viewProjection);
      const unit = pixelsOfUnit(view, high);
      let left = triangles;
      let longest = 0;
      worst.clear();
      places.forEach((place, i) => {
        const { part, matrix, scale } = place;
        lists[i] = NONE;
        // joints move a part away from where it is in rest
        if (!isShown(part) || (matrix && !isSeen(balls, i * 4))) {
          return;
        }
        pixels[i] = unit / distanceTo(view.eye, place);
        const size = balls[i * 4 + 3] * 2 * pixels[i];
        if (!matrix || size >= NOTICED) {
          lists[i] = 0;
          left -= trianglesIn(part, 0);
          worst.push(i, parts[part].errors[0] * scale * pixels[i]);
        } else {
          worst.push(i, size);
        }
      });

      while (worst.count() > 0 && worst.heaviest() > error) {
        const i = worst.pop();
        const { part, scale } = places[i];
        const next = lists[i] + 1;
        const more = trianglesIn(part, next) - (next > 0 ? trianglesIn(part, next - 1) : 0);
        if (more <= left) {
          left -= more;
          lists[i] = next;
          longest = Math.max(longest, next);
          worst.push(i, parts[part].errors[next] * scale * pixels[i]);
        }
      }
      return longest;
    },
  };
}

/** how many pixels something of the size 1 covers at the distance 1 */
export function pixelsOfUnit({ viewProjection: matrix }: View, high: number) {
  return (Math.hypot(matrix[1], matrix[5], matrix[9]) * high) / 2;
}

function ballOf({ low, high }: Place) {
  const middle = low.map((value, k) => (value + high[k]) / 2);
  return [...middle, Math.hypot(...high.map((value, k) => value - middle[k]))];
}

/** to the nearest spot of its box, but never nothing: the camera may be in it */
function distanceTo(eye: number[], { low, high }: Place) {
  let [away, size] = [0, 0];
  // for every place in every picture: it leaves nothing behind to clean up
  for (let k = 0; k < 3; k += 1) {
    away += Math.max(low[k] - eye[k], 0, eye[k] - high[k]) ** 2;
    size += (high[k] - low[k]) ** 2;
  }
  return Math.max(Math.sqrt(away), Math.sqrt(size) / 20, 1e-3);
}

/** the box around a box that is somewhere else */
function boxIn(matrix: Matrix, low: number[], high: number[]) {
  const corners = Array.from({ length: 8 }, (_, corner) => {
    const at = low.map((value, k) => ((corner >> k) & 1 ? high[k] : value));
    return [...multiply(matrix, moveTo(at)).subarray(12, 15)];
  });
  const along = (pick: (...values: number[]) => number) =>
    [0, 1, 2].map((k) => pick(...corners.map((corner) => corner[k])));
  return { low: along(Math.min), high: along(Math.max) };
}

const moveTo = ([x, y, z]: number[]): Matrix =>
  Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1);

/** how much larger a matrix makes things, along the side where it does so most */
const sizeOf = (matrix: Matrix) =>
  Math.max(...[0, 4, 8].map((at) => Math.hypot(...matrix.subarray(at, at + 3))));

/** less than nothing where left is right */
function volumeOf([rightX, rightY, rightZ, , upX, upY, upZ, , backX, backY, backZ]: Matrix) {
  return (
    rightX * (upY * backZ - upZ * backY) +
    rightY * (upZ * backX - upX * backZ) +
    rightZ * (upX * backY - upY * backX)
  );
}
