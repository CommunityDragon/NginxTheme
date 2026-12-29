// Puts a small .glb together: the tests name the lists of numbers it has, and point at them by their place.
import { ByteWriter } from "../byte-writer.ts";

const FLOAT = 5126;
const UINT = 5125;
const USHORT = 5123;
const UBYTE = 5121;

export interface NumberList {
  type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4";
  componentType: number;
  normalized?: boolean;
  count: number;
  bytes: ArrayBuffer;
  /** from one item to the next, for a list with another one between its items */
  byteStride?: number;
}

/** the list that lies between the items of another one, `byteOffset` after its start */
export interface InnerList extends Omit<NumberList, "bytes" | "byteStride"> {
  bufferView: number;
  byteOffset: number;
}

const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

const listOf = (type: NumberList["type"], componentType: number, values: ArrayLike<number>) => ({
  type,
  componentType,
  count: values.length / WIDTHS[type],
});

export const floats = (type: NumberList["type"], ...values: number[]): NumberList => ({
  ...listOf(type, FLOAT, values),
  bytes: Float32Array.from(values).buffer,
});

export const indices = (...values: number[]): NumberList => ({
  ...listOf("SCALAR", UINT, values),
  bytes: Uint32Array.from(values).buffer,
});

export const joints = (...values: number[]): NumberList => ({
  ...listOf("VEC4", USHORT, values),
  bytes: Uint16Array.from(values).buffer,
});

/** shares of 1, each in a byte */
export const shares = (type: NumberList["type"], ...values: number[]): NumberList => ({
  ...listOf(type, UBYTE, values),
  normalized: true,
  bytes: Uint8Array.from(values).buffer,
});

/** the file: `json` without its lists, and the lists; the `pictures` are in the views after those */
export function smallGlb(
  json: object,
  lists: NumberList[],
  pictures: Uint8Array[] = [],
  inner: InnerList[] = [],
) {
  const bin = new ByteWriter();
  const add = (bytes: ArrayBuffer | Uint8Array) => {
    const view = { byteOffset: bin.size, byteLength: bytes.byteLength };
    bin.add(bytes).bytes(...new Array((4 - (bytes.byteLength % 4)) % 4).fill(0));
    return view;
  };

  const listViews = lists.map(({ bytes, byteStride }) => ({ ...add(bytes), byteStride }));
  const pictureViews = pictures.map((picture) => add(picture));
  const own = lists.map(({ bytes: _, byteStride: __, ...list }, bufferView) => ({
    ...list,
    bufferView,
  }));
  const whole = {
    ...json,
    accessors: [...own, ...inner],
    bufferViews: [...listViews, ...pictureViews],
    images: pictures.map((_, i) => ({ bufferView: lists.length + i, mimeType: "image/png" })),
  };
  const text = new TextEncoder().encode(JSON.stringify(whole));
  const textSize = Math.ceil(text.length / 4) * 4;

  return new ByteWriter()
    .text("glTF", 4)
    .words(2, 12 + 8 + textSize + 8 + bin.size, textSize)
    .text("JSON", 4)
    .add(text)
    .bytes(...new Array(textSize - text.length).fill(0x20))
    .words(bin.size)
    .text("BIN", 4)
    .add(bin.done())
    .done();
}
