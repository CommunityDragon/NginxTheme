// Reads a .skn, League's skinned mesh: one vertex list cut into named parts (submeshes), each with a
// texture of its own. Versions 0 (one nameless part), 1, 2 and 4 (vertices of 52, 56 or 72 bytes).
import { ByteReader, FormatError } from "../scene/bytes.ts";
import type { Matrix } from "../scene/matrix.ts";

const MAGIC = 0x00112233;
const PART_NAME_SIZE = 64;
/** a vertex: position, 4 influences, 4 weights, normal, uv; later versions add a colour and a tangent */
const PLAIN_VERTEX_SIZE = 52;
/** version 4's bounding box (6 floats) and sphere (4) */
const BOUNDS_SIZE = 40;
/** version 4's flag for triangles that count each part's vertices from 0. Files without it, all from
 *  before late 2026, count through the whole mesh */
const COUNTS_BY_PART = 2;
/** version 4's flag for parts with a list of their own of the influences they use. A vertex names one in a
 *  byte, and a skeleton can have more than those 256 */
const HAS_PART_LISTS = 1;
/** a list names its part in the low bits; the high bit marks the last list */
const PART_OF_LIST = 0x7f;

/** a named part of the mesh: a run of its indices */
export interface MeshPart {
  name: string;
  firstIndex: number;
  indexCount: number;
  /** where it stands, for a part of a place: the same tree may stand there twenty times. Without them it is
   *  there once, where the joints have it */
  copies?: Matrix[];
}

/** a mesh, right-handed (bytes.ts) */
export interface Mesh {
  parts: MeshPart[];
  /** three per triangle, counted through the whole mesh */
  indices: Uint32Array;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** four per vertex: places in the skeleton's influences */
  influences: Uint16Array;
  /** four per vertex, adding up to 1 */
  weights: Float32Array;
}

export function parseSkn(buffer: ArrayBuffer): Mesh {
  const reader = new ByteReader(buffer);
  if (reader.uint32() !== MAGIC) {
    throw new FormatError("not a .skn file");
  }
  const major = reader.uint16();
  reader.uint16();
  if (![0, 1, 2, 4].includes(major)) {
    throw new FormatError(`.skn version ${major}`);
  }

  const { parts, firstVertices } = readParts(reader, major === 0 ? 0 : reader.uint32());
  const flags = major === 4 ? reader.uint32() : 0;
  const indexCount = reader.uint32();
  const vertexCount = reader.uint32();
  let vertexSize = PLAIN_VERTEX_SIZE;
  if (major === 4) {
    vertexSize = reader.uint32();
    reader.uint32();
    reader.at += BOUNDS_SIZE;
  }
  if (major === 0) {
    parts.push({ name: "Base", firstIndex: 0, indexCount });
  }

  const lists = (flags & HAS_PART_LISTS) === 0 ? new Map() : readPartLists(reader);
  const indices = new Uint32Array(indexCount);
  for (let i = 0; i < indexCount; i += 1) {
    indices[i] = reader.uint16();
  }
  if ((flags & COUNTS_BY_PART) !== 0) {
    countThroughMesh(indices, parts, firstVertices);
  }
  turnTriangles(indices);
  const mesh = { parts, indices, ...readVertices(reader, vertexCount, vertexSize) };
  parts.forEach((part, i) => {
    applyList(mesh, part, lists.get(i));
  });
  return mesh;
}

function readParts(reader: ByteReader, count: number) {
  const parts: MeshPart[] = [];
  const firstVertices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const name = reader.text(PART_NAME_SIZE);
    firstVertices.push(reader.uint32());
    // how many vertices it has: its indices say it already
    reader.uint32();
    parts.push({ name, firstIndex: reader.uint32(), indexCount: reader.uint32() });
  }
  return { parts, firstVertices };
}

/** the influences of the parts that have a list, by the part's number */
function readPartLists(reader: ByteReader) {
  const lists = new Map<number, number[]>();
  const size = reader.uint16();
  const end = reader.at + size;
  while (reader.at < end) {
    const part = reader.uint8() & PART_OF_LIST;
    const count = reader.uint8();
    lists.set(
      part,
      Array.from({ length: count }, () => reader.uint16()),
    );
  }
  return lists;
}

/** turns the places in a part's own list into places in the skeleton's */
function applyList(
  { indices, influences }: Mesh,
  { firstIndex, indexCount }: MeshPart,
  list: number[] | undefined,
) {
  if (list === undefined) {
    return;
  }
  for (const vertex of new Set(indices.subarray(firstIndex, firstIndex + indexCount))) {
    for (let i = vertex * 4; i < vertex * 4 + 4; i += 1) {
      influences[i] = list[influences[i]] ?? 0;
    }
  }
}

function countThroughMesh(indices: Uint32Array, parts: MeshPart[], firstVertices: number[]) {
  parts.forEach(({ firstIndex, indexCount }, part) => {
    for (let i = firstIndex; i < firstIndex + indexCount; i += 1) {
      indices[i] += firstVertices[part];
    }
  });
}

/** a mirrored triangle faces the other way: swapping two corners turns it back */
function turnTriangles(indices: Uint32Array) {
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const second = indices[i + 1];
    indices[i + 1] = indices[i + 2];
    indices[i + 2] = second;
  }
}

function readVertices(reader: ByteReader, count: number, size: number) {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const influences = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const start = reader.at;

  for (let i = 0; i < count; i += 1) {
    reader.seek(start + i * size);
    positions.set(reader.position(), i * 3);
    influences.set([reader.uint8(), reader.uint8(), reader.uint8(), reader.uint8()], i * 4);
    weights.set(readWeights(reader), i * 4);
    normals.set(unit(reader.position()), i * 3);
    uvs.set([reader.float32(), reader.float32()], i * 2);
  }
  return { positions, normals, uvs, influences, weights };
}

/** four weights, scaled to add up to 1; a vertex without any follows its first joint */
function readWeights(reader: ByteReader) {
  const weights = [reader.float32(), reader.float32(), reader.float32(), reader.float32()];
  const sum = weights.reduce((total, weight) => total + weight, 0);
  return sum > 0 ? weights.map((weight) => weight / sum) : [1, 0, 0, 0];
}

/** a direction at length 1; one without a length points up */
function unit([x, y, z]: number[]) {
  const size = Math.hypot(x, y, z);
  return size > 0 ? [x / size, y / size, z / size] : [0, 1, 0];
}
