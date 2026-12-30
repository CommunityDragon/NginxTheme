// Reads a .glb (glTF 2.0, binary): the JSON that says what is there, and the numbers and pictures in the run of
// bytes after it. Only what the files of the games' models and maps have; anything else is a FormatError.
import { FormatError } from "./bytes.ts";
import type { Transform } from "./matrix.ts";

const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const HEADER_SIZE = 12;
/** a chunk's length and what it is */
const CHUNK_HEADER_SIZE = 8;

/** what glTF's numbers for the kinds of values stand for, with the largest of the whole numbers */
const VALUES = {
  5120: { size: 1, most: 127, read: "getInt8" },
  5121: { size: 1, most: 255, read: "getUint8" },
  5122: { size: 2, most: 32767, read: "getInt16" },
  5123: { size: 2, most: 65535, read: "getUint16" },
  5125: { size: 4, most: 4294967295, read: "getUint32" },
  5126: { size: 4, most: 1, read: "getFloat32" },
} as const;

/** how many values one item of a list has */
const ITEMS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export interface GltfNode extends Partial<Transform> {
  name?: string;
  children?: number[];
  mesh?: number;
  skin?: number;
}

export interface GltfPrimitive {
  attributes: Partial<Record<string, number>>;
  indices: number;
  material?: number;
  extensions?: {
    /** the material in each of the file's variants, by their numbers */
    KHR_materials_variants?: { mappings: { material: number; variants: number[] }[] };
  };
  extras?: { part?: string };
}

interface TextureLink {
  index: number;
}

export interface GltfMaterial {
  pbrMetallicRoughness?: {
    baseColorTexture?: TextureLink;
    baseColorFactor?: number[];
    metallicRoughnessTexture?: TextureLink;
    metallicFactor?: number;
    roughnessFactor?: number;
  };
  normalTexture?: TextureLink & { scale?: number };
  occlusionTexture?: TextureLink & { strength?: number };
  emissiveTexture?: TextureLink;
  emissiveFactor?: number[];
  alphaMode?: "OPAQUE" | "MASK" | "BLEND";
  alphaCutoff?: number;
  doubleSided?: boolean;
  extensions?: {
    /** its colours are painted on: no light falls on it */
    KHR_materials_unlit?: object;
    KHR_materials_emissive_strength?: { emissiveStrength?: number };
  };
}

export interface GltfAnimation {
  name: string;
  channels: {
    sampler: number;
    target: { node?: number; path: "translation" | "rotation" | "scale" | "weights" };
  }[];
  samplers: { input: number; output: number; interpolation?: string }[];
}

interface Accessor {
  bufferView: number;
  byteOffset?: number;
  componentType: keyof typeof VALUES;
  normalized?: boolean;
  count: number;
  type: keyof typeof ITEMS;
  /** the lowest and the highest of its items, which places in space always have */
  min?: number[];
  max?: number[];
}

interface Contents {
  scenes?: { nodes: number[] }[];
  nodes: GltfNode[];
  meshes: { primitives: GltfPrimitive[] }[];
  skins?: { joints: number[]; inverseBindMatrices: number }[];
  materials?: GltfMaterial[];
  textures?: { source: number }[];
  images?: { bufferView: number; mimeType: string }[];
  animations?: GltfAnimation[];
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  extensions?: { KHR_materials_variants?: { variants: { name: string }[] } };
}

export interface GlbFile {
  json: Contents;
  /** a list of the file; whole numbers that stand for a share of 1 come as that share */
  numbers(accessor: number): Float32Array | Uint32Array;
  /** a picture of the file */
  picture(image: number): Blob;
  /** the bytes of one, as they lie in the file */
  pictureBytes(image: number): Uint8Array<ArrayBuffer>;
}

export function readGlb(buffer: ArrayBuffer): GlbFile {
  const file = new DataView(buffer);
  if (buffer.byteLength < HEADER_SIZE || file.getUint32(0, true) !== MAGIC) {
    throw new FormatError("not a .glb");
  }
  const size = file.getUint32(HEADER_SIZE, true);
  if (file.getUint32(HEADER_SIZE + 4, true) !== JSON_CHUNK) {
    throw new FormatError("a .glb without its JSON");
  }
  const text = new Uint8Array(buffer, HEADER_SIZE + CHUNK_HEADER_SIZE, size);
  const json = JSON.parse(new TextDecoder().decode(text)) as Contents;
  const start = HEADER_SIZE + CHUNK_HEADER_SIZE * 2 + size;
  const pictureBytes = (image: number) => {
    const { byteOffset = 0, byteLength } = json.bufferViews[(json.images ?? [])[image].bufferView];
    return new Uint8Array(buffer, start + byteOffset, byteLength);
  };

  return {
    json,
    numbers(accessor) {
      const list = json.accessors[accessor];
      const { byteOffset = 0, byteStride = 0 } = json.bufferViews[list.bufferView];
      const place = start + byteOffset + (list.byteOffset ?? 0);
      return sideBySide(buffer, list, place, byteStride) ?? readList(file, list, place, byteStride);
    },
    pictureBytes,
    picture: (image) =>
      new Blob([pictureBytes(image)], { type: (json.images ?? [])[image].mimeType }),
  };
}

/** a picture of the file as it is, undefined for one that the browser cannot read */
export const openPicture = (file: GlbFile, image: number): Promise<ImageBitmap | undefined> =>
  createImageBitmap(file.picture(image), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  }).catch(() => undefined);

/** the arrays that read numbers as they lie in the file. All computers with a browser have the lowest byte
 *  first, as the file does */
const PLAIN = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

/** a list of plain numbers without a gap, at once: a model has millions of them */
function sideBySide(buffer: ArrayBuffer, list: Accessor, place: number, stride: number) {
  const { componentType, normalized, count, type } = list;
  const width = ITEMS[type];
  const Values = PLAIN[componentType as keyof typeof PLAIN];
  const size = Values?.BYTES_PER_ELEMENT;
  const isTight = stride === 0 || stride === width * size;
  if (!Values || normalized || !isTight || !width || place % size !== 0) {
    return undefined;
  }
  const values = new Values(buffer, place, count * width);
  return componentType === 5126 ? new Float32Array(values) : new Uint32Array(values);
}

/** `stride` is from one item to the next, 0 when they lie side by side */
function readList(file: DataView, list: Accessor, place: number, stride: number) {
  const { componentType, normalized, count, type } = list;
  const width = ITEMS[type];
  const kind = VALUES[componentType];
  if (!width || !kind) {
    throw new FormatError(`a list of ${type}, ${componentType}`);
  }
  const step = stride || width * kind.size;
  const isWhole = kind.read !== "getFloat32" && !normalized;
  const values = isWhole ? new Uint32Array(count * width) : new Float32Array(count * width);
  const share = normalized ? 1 / kind.most : 1;

  for (let item = 0; item < count; item += 1) {
    for (let k = 0; k < width; k += 1) {
      const value = file[kind.read](place + item * step + k * kind.size, true);
      // the lowest whole number is one further from 0 than the largest
      values[item * width + k] = normalized ? Math.max(-1, value * share) : value;
    }
  }
  return values;
}
