// What the camera sees of the boxes around the pieces, and how large a metre is there on the picture. It looks a
// little further than the picture reaches, so that what was chosen for one picture is good for the next ones.
import type { Matrix } from "../scene/matrix.ts";
import { axes, type Shot, viewFrom } from "../scene/view.ts";

/** by how much more it sees to each side, as a share of the picture */
const MARGIN = 0.12;
/** nothing counts as nearer than this, in metres: one stands right at a wall, but not in it */
const NEAREST = 0.4;
const PLANES = 4;

export interface Aim {
  shot: Shot;
  /** how many pixels high the picture is */
  height: number;
  /** the camera may move so many metres before there has to be a new aim */
  slack: number;
}

export type Sight = ReturnType<typeof createSight>;

/** `boxes` has the lowest and the highest corner of each piece */
export function createSight(boxes: Float32Array) {
  /** the sides of what is seen, each as x, y, z and w of a plane; what is behind one is out of sight */
  const planes = new Float32Array(PLANES * 4);
  const eye = new Float32Array(3);
  let pixels = 1;
  let slack = -1;

  return {
    aim(aim: Aim) {
      const view = viewFrom(aim.shot);
      setPlanes(planes, view.viewProjection, aim.slack);
      eye.set(view.eye);
      ({ slack } = aim);
      pixels = aim.height / (2 * Math.tan(aim.shot.angle / 2));
    },
    /** whether everything that this camera shows is in sight */
    covers(shot: Shot) {
      const [right, up, back] = axes(shot.turn, shot.tilt);
      const away = Math.hypot(
        ...shot.target.map((value, k) => value + back[k] * shot.distance - eye[k]),
      );
      const high = Math.tan(shot.angle / 2);
      const wide = high * shot.aspect;
      return (
        away <= slack &&
        [-wide, wide].every((x) =>
          [-high, high].every((y) =>
            isInside(back.map((value, k) => right[k] * x + up[k] * y - value)),
          ),
        )
      );
    },
    /** where the camera was at the last aim */
    eye: () => [...eye],
    isSeen: (piece: number) => isInSight(boxes, piece),
    /** how many metres it is to the nearest point of a piece's box */
    distanceTo: (piece: number) => distanceToBox(boxes, piece),
    /** how many pixels high a metre is at the nearest point of a box, 0 when that is out of sight. `list` has
     *  boxes like those of the pieces */
    pixelsAt: (list: Float32Array, box: number) =>
      isInSight(list, box) ? pixels / distanceToBox(list, box) : 0,
    /** how many pixels a metre has, a metre away */
    pixels: () => pixels,
  };

  function isInSight(list: Float32Array, box: number) {
    // hot: hundreds of pieces for each choice, and all pictures on them. A list for x, y and z would be garbage
    const at = box * 6;
    for (let plane = 0; plane < planes.length; plane += 4) {
      const x = planes[plane];
      const y = planes[plane + 1];
      const z = planes[plane + 2];
      const furthest =
        x * list[x > 0 ? at + 3 : at] +
        y * list[y > 0 ? at + 4 : at + 1] +
        z * list[z > 0 ? at + 5 : at + 2] +
        planes[plane + 3];
      if (furthest < 0) {
        return false;
      }
    }
    return true;
  }

  function distanceToBox(list: Float32Array, box: number) {
    let square = 0;
    for (let k = 0; k < 3; k += 1) {
      const low = list[box * 6 + k] - eye[k];
      const high = eye[k] - list[box * 6 + 3 + k];
      const away = Math.max(low, 0, high);
      square += away * away;
    }
    return Math.max(NEAREST, Math.sqrt(square));
  }

  /** a direction from the eye */
  function isInside(direction: number[]) {
    for (let plane = 0; plane < planes.length; plane += 4) {
      const side =
        planes[plane] * direction[0] +
        planes[plane + 1] * direction[1] +
        planes[plane + 2] * direction[2];
      if (side < 0) {
        return false;
      }
    }
    return true;
  }
}

/** the four sides of the picture, moved outwards */
function setPlanes(planes: Float32Array, matrix: Matrix, slack: number) {
  for (let plane = 0; plane < PLANES; plane += 1) {
    const row = plane >> 1;
    const sign = plane % 2 === 0 ? 1 : -1;
    const at = plane * 4;
    for (let k = 0; k < 4; k += 1) {
      planes[at + k] = matrix[k * 4 + 3] * (1 + MARGIN) + matrix[k * 4 + row] * sign;
    }

    const size = Math.hypot(planes[at], planes[at + 1], planes[at + 2]);
    for (let k = 0; k < 4; k += 1) {
      planes[at + k] /= size;
    }
    planes[at + 3] += slack;
  }
}
