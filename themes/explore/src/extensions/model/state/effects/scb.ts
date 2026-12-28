// Reads a .scb, the plain mesh a particle can be drawn as: triangles without joints. The numbers stay as
// the game has them, left-handed, like everything in this folder (see definition.ts).
import { ByteReader, FormatError } from "../../../../lib/scene/bytes.ts";

const MAGIC = "r3d2Mesh";
const NAME_SIZE = 128;
const MATERIAL_SIZE = 64;
/** the box around the mesh: six floats */
const BOUNDS_SIZE = 24;

/** a mesh with three vertices of its own for each triangle, as each corner has its own uv */
export interface ScbMesh {
  vertexCount: number;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** four bytes a vertex: red, green, blue, strength */
  colors: Uint8Array;
  /** its first and last point along z */
  depth: number[];
}

export function parseScb(buffer: ArrayBuffer): ScbMesh {
  const reader = new ByteReader(buffer);
  if (reader.text(MAGIC.length) !== MAGIC) {
    throw new FormatError("not a .scb file");
  }
  const [major, minor] = [reader.uint16(), reader.uint16()];
  if (major !== 2 && major !== 3 && major !== 1) {
    throw new FormatError(`.scb version ${major}.${minor}`);
  }
  reader.at += NAME_SIZE;
  const pointCount = reader.uint32();
  const triangleCount = reader.uint32();
  // whether each triangle has colours, which come last and which the game does not draw with
  reader.uint32();
  reader.at += BOUNDS_SIZE;
  const hasColors = major === 3 && minor === 2 && reader.uint32() === 1;

  const points = Array.from({ length: pointCount }, () => reader.vector());
  const pointColors = hasColors
    ? Array.from({ length: pointCount }, () => readColor(reader))
    : undefined;
  // the middle of the mesh
  reader.vector();
  return readTriangles(reader, triangleCount, points, pointColors);
}

/** stored as blue, green, red, strength */
function readColor(reader: ByteReader) {
  const [blue, green, red, strength] = [
    reader.uint8(),
    reader.uint8(),
    reader.uint8(),
    reader.uint8(),
  ];
  return [red, green, blue, strength];
}

function readTriangles(
  reader: ByteReader,
  count: number,
  points: number[][],
  pointColors: number[][] | undefined,
): ScbMesh {
  const corners: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < count; i += 1) {
    corners.push(reader.uint32(), reader.uint32(), reader.uint32());
    reader.at += MATERIAL_SIZE;
    const [across, down] = [reader.vector(), reader.vector()];
    across.forEach((value, k) => {
      uvs.push(value, down[k]);
    });
  }

  const normals = smoothNormals(corners, points);
  const depths = corners.map((point) => points[point][2]);
  return {
    vertexCount: corners.length,
    positions: Float32Array.from(corners.flatMap((point) => points[point])),
    normals: Float32Array.from(corners.flatMap((point) => normals[point])),
    uvs: Float32Array.from(uvs),
    colors: Uint8Array.from(
      corners.flatMap((point) => pointColors?.[point] ?? [255, 255, 255, 255]),
    ),
    depth: depths.reduce(
      ([first, last], z) => [Math.min(first, z), Math.max(last, z)],
      [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    ),
  };
}

/** where each point faces: the average of its triangles, the large ones counting more */
function smoothNormals(corners: number[], points: number[][]) {
  const normals = points.map(() => [0, 0, 0]);
  for (let i = 0; i < corners.length; i += 3) {
    const triangle = corners.slice(i, i + 3);
    const [from, ...ends] = triangle.map((point) => points[point]);
    const [one, other] = ends.map((end) => end.map((value, k) => value - from[k]));
    const facing = [
      one[1] * other[2] - one[2] * other[1],
      one[2] * other[0] - one[0] * other[2],
      one[0] * other[1] - one[1] * other[0],
    ];
    for (const point of triangle) {
      normals[point] = normals[point].map((value, k) => value + facing[k]);
    }
  }
  return normals.map((normal) => {
    const size = Math.hypot(...normal);
    return size > 0 ? normal.map((value) => value / size) : [0, 1, 0];
  });
}
