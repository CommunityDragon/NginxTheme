// Reads single values out of a map's vertices, which stay the bytes they are in the file.
import type { MapGeometry, MapMesh, Use, VertexInput } from "./mapgeo.ts";

/** gives a part of a vertex's value: 0 for x, 1 for y, 2 for z */
export type ReadValue = (vertex: number, part: number) => number;

/** how many vertices a mesh's buffers have */
export function vertexCount({ vertexBuffers }: MapGeometry, { inputs }: MapMesh) {
  const [first] = inputs;
  return first ? Math.floor(vertexBuffers[first.buffer].byteLength / first.stride) : 0;
}

/** reads one of a mesh's values, undefined when it has none or not as numbers */
export function valueReader(
  { vertexBuffers }: MapGeometry,
  { inputs }: MapMesh,
  use: Use,
): ReadValue | undefined {
  const input = inputs.find((candidate) => candidate.use === use);
  if (!input || input.format === "color") {
    return undefined;
  }
  const bytes = vertexBuffers[input.buffer];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return numberReader(view, input);
}

/** reads where a mesh's vertices are in the world */
export function placeReader(geometry: MapGeometry, mesh: MapMesh) {
  const read = valueReader(geometry, mesh, "position");
  const { world } = mesh;
  return (
    read &&
    ((vertex: number) => {
      const [x, y, z] = [read(vertex, 0), read(vertex, 1), read(vertex, 2)];
      return [0, 1, 2].map(
        (k) => world[k] * x + world[k + 4] * y + world[k + 8] * z + world[k + 12],
      );
    })
  );
}

function numberReader(view: DataView, { format, offset, stride }: VertexInput): ReadValue {
  return format.startsWith("half")
    ? (vertex, part) => fromHalf(view.getUint16(vertex * stride + offset + part * 2, true))
    : (vertex, part) => view.getFloat32(vertex * stride + offset + part * 4, true);
}

/** a number stored in 16 bits: a sign, 5 bits of size and 10 of the number itself */
function fromHalf(bits: number) {
  const sign = bits >> 15 === 0 ? 1 : -1;
  const size = (bits >> 10) & 31;
  const part = (bits & 1023) / 1024;
  return sign * (size === 0 ? 2 ** -14 * part : 2 ** (size - 15) * (1 + part));
}
