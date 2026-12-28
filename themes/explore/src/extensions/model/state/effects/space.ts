// Turns and places in the game's space (left-handed, y up, z forward), for the effects.
import { type Matrix, multiply } from "../matrix.ts";

/** where something is and which way it is turned; the matrix only turns */
export interface Place {
  position: number[];
  turn: Matrix;
  /** where its beams end */
  target: number[];
}

const DEGREE = Math.PI / 180;
const BEAM_REACH = 500;

export const identity = (): Matrix =>
  Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);

/** between the game's left-handed space and the viewer's right-handed one (bytes.ts), either way */
export const MIRROR: Matrix = Float32Array.of(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
export const mirrored = ([x, y, z]: number[]) => [-x, y, z];
/** a joint's matrix of the viewer's (motion.ts) as the game has it */
export const inGame = (matrix: Matrix): Matrix => multiply(MIRROR, multiply(matrix, MIRROR));

/** a matrix as a place: its move, and its axes at length 1 */
export function placeAt(matrix: Matrix, target?: number[]): Place {
  const turn = identity();
  for (let k = 0; k < 12; k += 4) {
    turn.set(unit(Array.from(matrix.subarray(k, k + 3))), k);
  }
  const position = Array.from(matrix.subarray(12, 15));
  return { position, turn, target: target ?? inFront(position) };
}

/** where the beams go of an effect nobody gave a second end: straight ahead of the champion */
export const inFront = ([x, y, z]: number[]) => [x, y, z + BEAM_REACH];

/** degrees about z, then x, then y, as the game turns everything. Leaves the move alone */
export function setTurn(out: Matrix, [x, y, z]: number[]): Matrix {
  const [sinX, cosX] = [Math.sin(x * DEGREE), Math.cos(x * DEGREE)];
  const [sinY, cosY] = [Math.sin(y * DEGREE), Math.cos(y * DEGREE)];
  const [sinZ, cosZ] = [Math.sin(z * DEGREE), Math.cos(z * DEGREE)];
  out[0] = cosY * cosZ + sinY * sinX * sinZ;
  out[1] = cosX * sinZ;
  out[2] = -sinY * cosZ + cosY * sinX * sinZ;
  out[4] = -cosY * sinZ + sinY * sinX * cosZ;
  out[5] = cosX * cosZ;
  out[6] = sinY * sinZ + cosY * sinX * cosZ;
  out[8] = sinY * cosX;
  out[9] = -sinX;
  out[10] = cosY * cosX;
  return out;
}

export function setMove(out: Matrix, [x, y, z]: number[]): Matrix {
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}

/** turns the matrix's z to a direction, with its y as near to up as that allows */
export function setLookAlong(out: Matrix, direction: number[]): Matrix {
  const ahead = unit(direction);
  const side = unit(
    cross(Math.abs(ahead[1]) > 0.999 ? [0, 0, -Math.sign(ahead[1])] : [0, 1, 0], ahead),
  );
  out.set(side, 0);
  out.set(cross(ahead, side), 4);
  out.set(ahead, 8);
  return out;
}

/** a direction turned (and scaled) by the matrix, without its move */
export const turnBy = (matrix: Matrix, [x, y, z]: number[]) => [
  matrix[0] * x + matrix[4] * y + matrix[8] * z,
  matrix[1] * x + matrix[5] * y + matrix[9] * z,
  matrix[2] * x + matrix[6] * y + matrix[10] * z,
];

/** a direction turned about an axis of length 1, in degrees */
export function turnAbout(axis: number[], degrees: number, vector: number[]) {
  const [sin, cos] = [Math.sin(degrees * DEGREE), Math.cos(degrees * DEGREE)];
  const side = cross(axis, vector);
  const along = dot(axis, vector) * (1 - cos);
  return vector.map((value, k) => value * cos + side[k] * sin + axis[k] * along);
}

export const dot = (one: number[], other: number[]) =>
  one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

export const cross = (one: number[], other: number[]) => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];

export const lengthOf = ([x, y, z]: number[]) => Math.sqrt(x * x + y * y + z * z);

/** the same direction at length 1; one without a length stays as it is */
export function unit(vector: number[]) {
  const size = lengthOf(vector);
  return size > 0 ? vector.map((value) => value / size) : vector;
}
