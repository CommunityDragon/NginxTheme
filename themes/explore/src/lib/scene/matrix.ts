// The 4x4 matrices the 3D viewers need, column by column as WebGL and glTF store them.

export type Matrix = Float32Array;

/** a move, a turn (quaternion x, y, z, w) and a scale, applied scale first */
export interface Transform {
  translation: number[];
  rotation: number[];
  scale: number[];
}

/** move * turn * scale */
export function compose({ translation, rotation, scale }: Transform, out = new Float32Array(16)) {
  // taking the lists apart leaves an object behind for each number, and this runs for every joint of every picture
  const x = rotation[0];
  const y = rotation[1];
  const z = rotation[2];
  const w = rotation[3];
  const sizeX = scale[0];
  const sizeY = scale[1];
  const sizeZ = scale[2];

  out[0] = (1 - 2 * (y * y + z * z)) * sizeX;
  out[1] = 2 * (x * y + z * w) * sizeX;
  out[2] = 2 * (x * z - y * w) * sizeX;
  out[3] = 0;
  out[4] = 2 * (x * y - z * w) * sizeY;
  out[5] = (1 - 2 * (x * x + z * z)) * sizeY;
  out[6] = 2 * (y * z + x * w) * sizeY;
  out[7] = 0;
  out[8] = 2 * (x * z + y * w) * sizeZ;
  out[9] = 2 * (y * z - x * w) * sizeZ;
  out[10] = (1 - 2 * (x * x + y * y)) * sizeZ;
  out[11] = 0;
  out[12] = translation[0];
  out[13] = translation[1];
  out[14] = translation[2];
  out[15] = 1;
  return out;
}

/** changes nothing */
export const IDENTITY: Matrix = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);

/** between the game's left-handed space and the viewer's right-handed one (bytes.ts), either way */
export const MIRROR: Matrix = Float32Array.of(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);

/** left * right: right is applied first. `out` may be neither of them */
export function multiply(left: Matrix, right: Matrix, out: Matrix = new Float32Array(16)): Matrix {
  for (let column = 0; column < 16; column += 4) {
    for (let row = 0; row < 4; row += 1) {
      out[column + row] =
        left[row] * right[column] +
        left[row + 4] * right[column + 1] +
        left[row + 8] * right[column + 2] +
        left[row + 12] * right[column + 3];
    }
  }
  return out;
}

/** the inverse of a matrix that moves, turns and scales */
export function invert(matrix: Matrix): Matrix {
  const [right, up, back, move] = columnsOf(matrix);
  const rows = [cross(up, back), cross(back, right), cross(right, up)];
  const determinant = dot(right, rows[0]);
  const out = new Float32Array(16);
  rows.forEach((row, i) => {
    row.forEach((value, k) => {
      out[k * 4 + i] = value / determinant;
    });
    out[12 + i] = -dot(row, move) / determinant;
  });
  out[15] = 1;
  return out;
}

/** a matrix as the move, turn and scale it is made of */
export function decompose(matrix: Matrix): Transform {
  const [right, up, back, translation] = columnsOf(matrix);
  const axes = [right, up, back];
  const scale = axes.map((axis) => Math.hypot(...axis) || 1);
  const [turnedRight, turnedUp, turnedBack] = axes.map((axis, i) =>
    axis.map((value) => value / scale[i]),
  );
  return { translation, rotation: rotationOf(turnedRight, turnedUp, turnedBack), scale };
}

/** the three axes and the move, without the last row */
const columnsOf = (matrix: Matrix) =>
  [0, 4, 8, 12].map((at) => Array.from(matrix.subarray(at, at + 3)));

const dot = (one: number[], other: number[]) =>
  one.reduce((sum, value, k) => sum + value * other[k], 0);

const cross = (one: number[], other: number[]) => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];

/** where three axes point as a quaternion, from its largest part, which keeps the division safe */
function rotationOf(right: number[], up: number[], back: number[]) {
  const squares = [
    1 + right[0] - up[1] - back[2],
    1 - right[0] + up[1] - back[2],
    1 - right[0] - up[1] + back[2],
    1 + right[0] + up[1] + back[2],
  ];
  const largest = squares.indexOf(Math.max(...squares));
  const candidates = [
    [squares[0], right[1] + up[0], back[0] + right[2], up[2] - back[1]],
    [right[1] + up[0], squares[1], up[2] + back[1], back[0] - right[2]],
    [back[0] + right[2], up[2] + back[1], squares[2], right[1] - up[0]],
    [up[2] - back[1], back[0] - right[2], right[1] - up[0], squares[3]],
  ];

  const quaternion = candidates[largest];
  const size = Math.hypot(...quaternion);
  return quaternion.map((value) => value / size);
}

/** a camera's lens: `angle` is the height of what it sees, in radians */
export function perspective(angle: number, aspect: number, near: number, far: number): Matrix {
  const zoom = 1 / Math.tan(angle / 2);
  const out = new Float32Array(16);
  out[0] = zoom / aspect;
  out[5] = zoom;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}
