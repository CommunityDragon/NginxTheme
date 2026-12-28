// Writes .glb files (glTF 2.0, binary), which Blender and most other 3D programs open: a JSON that says what
// is there, and one run of bytes with all numbers and pictures. In metres, where League counts in
// centimetres.

export const METRES = 0.01;
const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;
/** glTF's numbers for what a value is stored as */
const FLOAT = 5126;
const UINT16 = 5123;
const UINT32 = 5125;
const INT16 = 5122;
/** glTF's numbers for what a run of bytes is for */
export const VERTEX_DATA = 34962;
export const INDEX_DATA = 34963;

export type Json = Record<string, unknown>;

/** the file as it grows: the lists of its JSON, and its binary part */
export interface Draft {
  bytes: Uint8Array<ArrayBuffer>[];
  size: number;
  bufferViews: Json[];
  accessors: Json[];
}

export const newDraft = (): Draft => ({ bytes: [], size: 0, bufferViews: [], accessors: [] });

type Values =
  | Float32Array<ArrayBuffer>
  | Uint32Array<ArrayBuffer>
  | Uint16Array<ArrayBuffer>
  | Int16Array<ArrayBuffer>;

/** adds a run of bytes, at a multiple of 4; returns its number */
export function addView(draft: Draft, values: Values | Uint8Array<ArrayBuffer>, target?: number) {
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  draft.bufferViews.push({
    buffer: 0,
    byteOffset: draft.size,
    byteLength: bytes.length,
    ...(target && { target }),
  });
  const padding = (4 - (bytes.length % 4)) % 4;
  draft.bytes.push(bytes, new Uint8Array(padding));
  draft.size += bytes.length + padding;
  return draft.bufferViews.length - 1;
}

/** how the numbers of a list are to be read */
interface Layout {
  type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4";
  target?: number;
  /** whole numbers that stand for -1 to 1 */
  normalized?: true;
  /** glTF asks for the smallest and largest values of positions and times */
  bounds?: true;
}

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** adds a list of values; returns its number */
export function addValues(
  draft: Draft,
  values: Values,
  { type, target, normalized, bounds }: Layout,
) {
  const size = SIZES[type];
  let componentType = FLOAT;
  if (values instanceof Uint16Array) {
    componentType = UINT16;
  } else if (values instanceof Uint32Array) {
    componentType = UINT32;
  } else if (values instanceof Int16Array) {
    componentType = INT16;
  }
  draft.accessors.push({
    bufferView: addView(draft, values, target),
    componentType,
    count: values.length / size,
    type,
    ...(normalized && { normalized }),
    ...(bounds && boundsOf(values, size)),
  });
  return draft.accessors.length - 1;
}

function boundsOf(values: Values, size: number) {
  const min = Array.from(values.subarray(0, size));
  const max = [...min];
  values.forEach((value, i) => {
    min[i % size] = Math.min(min[i % size], value);
    max[i % size] = Math.max(max[i % size], value);
  });
  return { min, max };
}

/** the whole file: `file` is its JSON, without the lists the draft has. The browser puts it together, so
 *  a map of 300 MB is not in memory twice */
export function packGlb(file: Json, draft: Draft): Blob {
  const json = {
    asset: { version: "2.0", generator: "CommunityDragon", copyright: "Riot Games" },
    ...file,
    accessors: draft.accessors,
    bufferViews: draft.bufferViews,
    buffers: [{ byteLength: draft.size }],
  };
  const text = new TextEncoder().encode(JSON.stringify(json));
  // spaces fill the JSON up to a multiple of 4
  const padded = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(0x20);
  padded.set(text);
  const total = 12 + 8 + padded.length + 8 + draft.size;
  const start = words(MAGIC, 2, total, padded.length, JSON_CHUNK);
  const parts = [start, padded, words(draft.size, BINARY_CHUNK), ...draft.bytes];
  return new Blob(parts, { type: "model/gltf-binary" });
}

/** numbers of 32 bits, as the file has them on every computer */
function words(...values: number[]) {
  const bytes = new Uint8Array(values.length * 4);
  const view = new DataView(bytes.buffer);
  for (const [i, value] of values.entries()) {
    view.setUint32(i * 4, value, true);
  }
  return bytes;
}

/** the browser saves the file; what can't be in a file's name becomes "_" */
export function offerGlb(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[^\w.-]+/g, "_")}.glb`;
  link.click();
  // the browser reads it after the click
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
