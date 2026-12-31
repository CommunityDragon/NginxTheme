// What a camera sees that circles a point: for the model viewer's camera and the map viewer's.
import { type Matrix, multiply, perspective } from "./matrix.ts";

/** what the camera sees, and from where */
export interface View {
  /** turns a point of the scene into one of the canvas */
  viewProjection: Matrix;
  right: number[];
  up: number[];
  eye: number[];
  /** only a piece of the picture is drawn, for one that is larger than what can be drawn at a time */
  piece?: Piece;
}

/** where a piece lies in the whole picture, in its pixels, from the left and from below, and how high the whole is */
export interface Piece {
  left: number;
  low: number;
  high: number;
}

/** where a camera is: round `target`, so far away, turned and tilted over it */
export interface Shot {
  target: number[];
  turn: number;
  tilt: number;
  distance: number;
  /** the height of what it sees, in radians */
  angle: number;
  /** the picture's width by its height */
  aspect: number;
  /** the nearest and the farthest it sees */
  near?: number;
  far?: number;
}

export function viewFrom({ target, turn, tilt, distance, angle, aspect, ...lens }: Shot): View {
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
  const { near = distance / 50, far = distance * 50 } = lens;
  const projection = perspective(angle, aspect, near, far);
  return { viewProjection: multiply(projection, view), right, up, eye };
}

/** the camera's right, up and back, for how far it has turned round and tilted over the scene */
export function axes(turn: number, tilt: number) {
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
