// Unpacks a piece of a map: undoes what makes it small in the file, and measures how much of the map each of
// its pictures covers, which says how sharp that has to be.
import { FormatError } from "../../lib/scene/bytes.ts";
import { type Piece, type Tree, VERTEX_BYTES, VERTEX_OFFSETS } from "../../lib/tiles/protocol.ts";

const ORIGIN_BYTES = 12;
/** the picture of what has only light on it, in the file */
const NO_PICTURE = 0xffff;
const UV_STEPS = 65535;

/** what the table says about a piece */
export interface PieceShape {
  vertexCount: number;
  /** how many triangles of each look */
  looks: ArrayLike<number>;
  step: number;
  uvLow: ArrayLike<number>;
  uvSize: number;
  /** the number that stands for no picture on the page */
  plain: number;
}

const indexCount = ({ looks }: PieceShape) => (looks[0] + looks[1] + looks[2]) * 3;

/** how many bytes it has on the page: its vertices, then its indices */
const unpackedBytes = (vertices: number, triangles: number) =>
  vertices * VERTEX_BYTES + triangles * 3 * 2;

/** and in the file, once that is inflated */
export const pieceBytes = (shape: PieceShape) =>
  ORIGIN_BYTES + unpackedBytes(shape.vertexCount, indexCount(shape) / 3);

/** the room that any piece of a map fits in, either way */
export function roomForPieces({ vertices, triangles }: Pick<Tree, "vertices" | "triangles">) {
  const most = (counts: Uint16Array) => counts.reduce((sum, count) => Math.max(sum, count), 0);
  return ORIGIN_BYTES + unpackedBytes(most(vertices), most(triangles));
}

/** light is stored as strong as it is, and the screen wants it encoded (sRGB) like the pictures */
const ENCODED_LIGHT = Uint8Array.from({ length: 256 }, (_, i) => {
  const light = i / 255;
  const encoded = light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
  return Math.round(encoded * 255);
});

/** `bytes` is what was inflated, and `room` where the piece goes */
export function unpackPiece(
  bytes: Uint8Array,
  shape: PieceShape,
  room: ArrayBuffer,
): Omit<Piece, "piece"> {
  if (bytes.length !== pieceBytes(shape)) {
    throw new FormatError(`a piece of ${bytes.length} bytes`);
  }
  const { vertexCount, step, uvLow, uvSize } = shape;
  const view = new DataView(bytes.buffer, bytes.byteOffset, ORIGIN_BYTES);
  const origin = [0, 4, 8].map((at) => view.getInt32(at, true));
  const size = vertexCount * VERTEX_BYTES;
  const vertices = new Uint8Array(room, 0, size);
  const indices = new Uint16Array(room, size, indexCount(shape));
  const frame = Float32Array.of(...origin, step, uvLow[0], uvLow[1], uvSize, 0);
  readVertices(bytes.subarray(ORIGIN_BYTES), vertices, shape);
  readIndices(bytes.subarray(ORIGIN_BYTES + size), indices);
  return {
    vertices,
    indices,
    frame,
    ...findRuns({ vertices, indices, frame }, shape),
  };
}

/** byte after byte of a vertex lies in a list of its own, each as the difference to the vertex before */
function readVertices(
  bytes: Uint8Array,
  vertices: Uint8Array<ArrayBuffer>,
  { vertexCount, plain }: PieceShape,
) {
  // hot: tens of thousands of numbers for each piece, and many pieces a second
  for (let place = 0; place < VERTEX_BYTES; place += 1) {
    const from = place * vertexCount;
    let value = 0;
    for (let i = 0; i < vertexCount; i += 1) {
      value = (value + bytes[from + i]) & 255;
      vertices[i * VERTEX_BYTES + place] = value;
    }
  }

  const numbers = new Uint16Array(vertices.buffer);
  for (let i = 0; i < vertexCount; i += 1) {
    const picture = i * 8 + 3;
    numbers[picture] = numbers[picture] === NO_PICTURE ? plain : numbers[picture];
    const light = i * VERTEX_BYTES + VERTEX_OFFSETS.light;
    for (let k = 0; k < 3; k += 1) {
      vertices[light + k] = ENCODED_LIGHT[vertices[light + k]];
    }
  }
}

/** each index is how far it is behind the next new vertex; the low bytes come first, then the high ones */
function readIndices(bytes: Uint8Array, indices: Uint16Array) {
  const { length: count } = indices;
  let next = 0;
  // hot
  for (let i = 0; i < count; i += 1) {
    const behind = bytes[i] | (bytes[count + i] << 8);
    indices[i] = next - behind;
    next += behind === 0 ? 1 : 0;
  }
}

/** the triangles lie by look, and in a look by picture */
function findRuns(
  { vertices, indices, frame }: Pick<Piece, "vertices" | "indices" | "frame">,
  shape: PieceShape,
) {
  const numbers = new Uint16Array(vertices.buffer);
  const pictureAt = (index: number) => numbers[indices[index] * 8 + 3];
  const runs: number[] = [];
  const spans: number[] = [];
  const boxes: number[] = [];
  let start = 0;
  for (let look = 0; look < 3; look += 1) {
    const end = start + shape.looks[look] * 3;
    while (start < end) {
      const picture = pictureAt(start);
      let stop = start + 3;
      while (stop < end && pictureAt(stop) === picture) {
        stop += 3;
      }

      runs.push(picture, look, start, stop - start);
      const own = indices.subarray(start, stop);
      spans.push(spanOf(numbers, own, shape));
      boxes.push(...boxOf(numbers, own, frame));
      start = stop;
    }
  }
  return {
    runs: Uint32Array.from(runs),
    spans: Float32Array.from(spans),
    boxes: Float32Array.from(boxes),
  };
}

/** how many numbers of 16 bits a vertex has, and where its place on the picture is among them */
const NUMBERS = VERTEX_BYTES / 2;
const ON_PICTURE = VERTEX_OFFSETS.uv / 2;

/** the lowest and the highest corner of some triangles, in metres */
function boxOf(numbers: Uint16Array, indices: Uint16Array, [x, y, z, step]: Float32Array) {
  const low = [0xffff, 0xffff, 0xffff];
  const high = [0, 0, 0];
  // hot
  for (const index of indices) {
    for (let k = 0; k < 3; k += 1) {
      const value = numbers[index * NUMBERS + k];
      low[k] = Math.min(value, low[k]);
      high[k] = Math.max(value, high[k]);
    }
  }
  return [
    (x + low[0]) * step,
    (y + low[1]) * step,
    (z + low[2]) * step,
    (x + high[0]) * step,
    (y + high[1]) * step,
    (z + high[2]) * step,
  ];
}

/** how many metres the whole of a picture covers on these triangles, taken together; 0 when they show only one
 *  spot of it */
function spanOf(numbers: Uint16Array, indices: Uint16Array, { step, uvSize }: PieceShape) {
  let [onMap, onPicture] = [0, 0];
  // hot
  for (let i = 0; i < indices.length; i += 3) {
    const [one, two, three] = [
      indices[i] * NUMBERS,
      indices[i + 1] * NUMBERS,
      indices[i + 2] * NUMBERS,
    ];
    const [x, y, z] = [
      numbers[two] - numbers[one],
      numbers[two + 1] - numbers[one + 1],
      numbers[two + 2] - numbers[one + 2],
    ];
    const [otherX, otherY, otherZ] = [
      numbers[three] - numbers[one],
      numbers[three + 1] - numbers[one + 1],
      numbers[three + 2] - numbers[one + 2],
    ];
    const [normalX, normalY, normalZ] = [
      y * otherZ - z * otherY,
      z * otherX - x * otherZ,
      x * otherY - y * otherX,
    ];
    onMap += Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);

    const [across, down] = [
      numbers[two + ON_PICTURE] - numbers[one + ON_PICTURE],
      numbers[two + ON_PICTURE + 1] - numbers[one + ON_PICTURE + 1],
    ];
    const [otherAcross, otherDown] = [
      numbers[three + ON_PICTURE] - numbers[one + ON_PICTURE],
      numbers[three + ON_PICTURE + 1] - numbers[one + ON_PICTURE + 1],
    ];
    onPicture += Math.abs(across * otherDown - down * otherAcross);
  }
  const unit = uvSize / UV_STEPS;
  return onPicture > 0 && unit > 0 ? (Math.sqrt(onMap / onPicture) * step) / unit : 0;
}
