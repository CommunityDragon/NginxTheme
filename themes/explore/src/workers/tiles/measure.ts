// Reads and measures the vertices of a piece: how it undoes the differences of the file, how much of the map its
// triangles cover, and how large a picture lies on them.
import { VERTEX_BYTES, VERTEX_OFFSETS } from "../../lib/tiles/protocol.ts";

const UV_STEPS = 65535;
/** how many numbers of 16 bits a vertex has, and where its place on the picture is among them */
const NUMBERS = VERTEX_BYTES / 2;
const ON_PICTURE = VERTEX_OFFSETS.uv / 2;

/** One byte of all vertices, each as the difference to the vertex before. It goes to a place in each of the rows of
 *  `out` */
export function readPlane(
  bytes: Uint8Array,
  out: Uint8Array,
  { place, stride }: { place: number; stride: number },
) {
  const { length } = bytes;
  let value = 0;
  // hot
  for (let i = 0; i < length; i += 1) {
    value = (value + bytes[i]) & 255;
    out[i * stride + place] = value;
  }
}

/** the lowest and the highest corner of some triangles, in metres. `stride` is how many numbers a vertex has */
export function boxOf(
  numbers: Uint16Array,
  indices: Uint16Array,
  { frame: [x, y, z, step], stride = NUMBERS }: { frame: Float32Array; stride?: number },
) {
  const low = [0xffff, 0xffff, 0xffff];
  const high = [0, 0, 0];
  // hot
  for (const index of indices) {
    for (let k = 0; k < 3; k += 1) {
      const value = numbers[index * stride + k];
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

interface OnPicture {
  /** the size of a step of the places, in metres, and how far the places on the picture go */
  step: number;
  uvSize: number;
  /** how many numbers a vertex has, and where its place on the picture is among them */
  stride?: number;
  onPicture?: number;
}

/** how many metres the whole of a picture covers on these triangles, taken together; 0 when they show only one
 *  spot of it */
export function spanOf(
  numbers: Uint16Array,
  indices: Uint16Array,
  { step, uvSize, stride = NUMBERS, onPicture: at = ON_PICTURE }: OnPicture,
) {
  let [onMap, onPicture] = [0, 0];
  // hot
  for (let i = 0; i < indices.length; i += 3) {
    const [one, two, three] = [
      indices[i] * stride,
      indices[i + 1] * stride,
      indices[i + 2] * stride,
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
      numbers[two + at] - numbers[one + at],
      numbers[two + at + 1] - numbers[one + at + 1],
    ];
    const [otherAcross, otherDown] = [
      numbers[three + at] - numbers[one + at],
      numbers[three + at + 1] - numbers[one + at + 1],
    ];
    onPicture += Math.abs(across * otherDown - down * otherAcross);
  }
  const unit = uvSize / UV_STEPS;
  return onPicture > 0 && unit > 0 ? (Math.sqrt(onMap / onPicture) * step) / unit : 0;
}
