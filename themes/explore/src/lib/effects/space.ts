// Turns and places in the game's space (left-handed, y up, z forward), for the effects.
import { type Matrix, MIRROR, multiply } from "../scene/matrix.ts";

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

// The following run for every particle of every picture, so they read their lists by number: to take one apart as
// [x, y, z] leaves an object behind for each of the three.

/** degrees about z, then x, then y, as the game turns everything. Leaves the move alone */
export function setTurn(out: Matrix, angles: number[]): Matrix {
  const sinX = Math.sin(angles[0] * DEGREE);
  const cosX = Math.cos(angles[0] * DEGREE);
  const sinY = Math.sin(angles[1] * DEGREE);
  const cosY = Math.cos(angles[1] * DEGREE);
  const sinZ = Math.sin(angles[2] * DEGREE);
  const cosZ = Math.cos(angles[2] * DEGREE);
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

export function setMove(out: Matrix, place: number[]): Matrix {
  out[12] = place[0];
  out[13] = place[1];
  out[14] = place[2];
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
export const turnBy = (matrix: Matrix, vector: number[]) => [
  matrix[0] * vector[0] + matrix[4] * vector[1] + matrix[8] * vector[2],
  matrix[1] * vector[0] + matrix[5] * vector[1] + matrix[9] * vector[2],
  matrix[2] * vector[0] + matrix[6] * vector[1] + matrix[10] * vector[2],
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

export const lengthOf = (vector: number[]) =>
  Math.sqrt(vector[0] * vector[0] + vector[1] * vector[1] + vector[2] * vector[2]);

/** the same direction at length 1; one without a length stays as it is */
export function unit(vector: number[]) {
  const size = lengthOf(vector);
  return size > 0 ? [vector[0] / size, vector[1] / size, vector[2] / size] : vector;
}
