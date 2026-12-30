// Unpacks a piece of a painted map: its vertices say which way they face, where they are on the picture of their
// light, and to which mesh they belong. The page gets the first two for the card, and the last one for each run.
import {
  type Coat,
  PAINTED_OFFSETS,
  type Piece,
  UNLIT,
  VERTEX_BYTES,
} from "../../lib/tiles/protocol.ts";
import { boxOf, readPlane, spanOf } from "./measure.ts";

/** the bytes of a vertex in the file: those of any map, and more where something in the piece has light */
const PLANES = { mesh: 12, facing: 14, lightPicture: 16, lightUv: 18 };
const LIT_PLANES = 22;

/** what the table says about a painted piece besides (`PieceShape`) */
export interface PaintedShape {
  /** of the whole map, as the page wants it */
  vertexBytes: number;
  isLit: boolean;
}

interface Shape {
  vertexCount: number;
  looks: ArrayLike<number>;
  step: number;
  uvSize: number;
  painted: PaintedShape;
}

export const planesOf = ({ isLit }: PaintedShape) => (isLit ? LIT_PLANES : VERTEX_BYTES);

/** what each vertex has that the page only wants for each run; used again for every piece */
let meshes = new Uint16Array(0);
let lights = new Uint16Array(0);

/** the bytes of the vertices after those that every map has */
export function readFinish(
  bytes: Uint8Array,
  vertices: Uint8Array<ArrayBuffer>,
  { vertexCount, painted }: Shape,
) {
  const { vertexBytes, isLit } = painted;
  if (meshes.length < vertexCount) {
    meshes = new Uint16Array(vertexCount);
    lights = new Uint16Array(vertexCount);
  }
  const plane = (from: number, out: Uint8Array, to: { place: number; stride: number }) =>
    readPlane(bytes.subarray(from * vertexCount, (from + 1) * vertexCount), out, to);
  const own = (list: Uint16Array) => new Uint8Array(list.buffer);
  const isHere = { stride: vertexBytes };
  for (const byte of [0, 1]) {
    plane(PLANES.mesh + byte, own(meshes), { place: byte, stride: 2 });
    plane(PLANES.facing + byte, vertices, { place: PAINTED_OFFSETS.facing + byte, ...isHere });
    if (isLit) {
      plane(PLANES.lightPicture + byte, own(lights), { place: byte, stride: 2 });
    }
  }
  if (!isLit) {
    lights.fill(UNLIT, 0, vertexCount);
  }

  if (vertexBytes > VERTEX_BYTES) {
    for (let byte = 0; isLit && byte < 4; byte += 1) {
      plane(PLANES.lightUv + byte, vertices, { place: PAINTED_OFFSETS.lightUv + byte, ...isHere });
    }
    const numbers = new Uint16Array(vertices.buffer);
    const [stride, place] = [vertexBytes / 2, PAINTED_OFFSETS.lightPicture / 2];
    for (let i = 0; i < vertexCount; i += 1) {
      numbers[i * stride + place] = lights[i];
    }
  }
}

/** like the runs of any piece, but each has one light and one mesh as well */
export function findPaintedRuns(
  { vertices, indices, frame }: Pick<Piece, "vertices" | "indices" | "frame">,
  shape: Shape,
) {
  const { looks, painted, step, uvSize } = shape;
  const stride = painted.vertexBytes / 2;
  const numbers = new Uint16Array(vertices.buffer);
  const pictureOf = (vertex: number) => numbers[vertex * stride + 3];
  const runs: number[] = [];
  const spans: number[] = [];
  const boxes: number[] = [];
  const coat = { lights: [] as number[], lightSpans: [] as number[], centres: [] as number[] };
  let start = 0;
  for (let look = 0; look < looks.length; look += 1) {
    const end = start + looks[look] * 3;
    while (start < end) {
      const first = indices[start];
      const [picture, light, mesh] = [pictureOf(first), lights[first], meshes[first]];
      let stop = start + 3;
      while (stop < end && isLike(indices[stop])) {
        stop += 3;
      }

      runs.push(picture, look, start, stop - start);
      const own = indices.subarray(start, stop);
      spans.push(spanOf(numbers, own, { step, uvSize, stride }));
      boxes.push(...boxOf(numbers, own, { frame, stride }));
      coat.lights.push(light);
      coat.centres.push(mesh);
      const onLight = { step, uvSize: 1, stride, onPicture: PAINTED_OFFSETS.lightUv / 2 };
      coat.lightSpans.push(light === UNLIT ? 0 : spanOf(numbers, own, onLight));
      start = stop;

      function isLike(vertex: number) {
        return pictureOf(vertex) === picture && lights[vertex] === light && meshes[vertex] === mesh;
      }
    }
  }
  const packed: Coat = {
    lights: Uint16Array.from(coat.lights),
    lightSpans: Float32Array.from(coat.lightSpans),
    centres: Uint16Array.from(coat.centres),
  };
  return {
    runs: Uint32Array.from(runs),
    spans: Float32Array.from(spans),
    boxes: Float32Array.from(boxes),
    coat: packed,
  };
}
