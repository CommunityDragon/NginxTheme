// A small light model for the tests, written like the real ones: a pole of squares that two joints hold, with a short
// and a long list of triangles, and an animation of three frames.
import { deflateRawSync } from "node:zlib";
import {
  FORMAT,
  HEADER_BYTES,
  type LightModel,
  type LightPart,
  MAGIC,
  TURN_STEPS,
  VERTEX_BYTES,
} from "../../src/lib/light-model/protocol.ts";
import type { Surface } from "../../src/lib/scene/surface.ts";

/** the vertices of a list that no shorter one has, and its triangles over those of all */
export interface ListSketch {
  vertices: Uint8Array;
  indices: number[];
}

const VERTICES = [4, 9];

/** a triangle names a new vertex in the order in which they lie there */
export const LISTS: ListSketch[] = [
  { vertices: verticesOf(0, VERTICES[0]), indices: [0, 1, 2, 2, 1, 3] },
  { vertices: verticesOf(VERTICES[0], VERTICES[1]), indices: [0, 4, 5, 5, 4, 6, 3, 7, 8] },
];

/** what the second joint does: it goes up, turns in every frame, and is as large all the time */
export const MOTION = {
  translations: [0, 1, 0, 0, 1.5, 0, 0, 3, 0],
  rotations: [0, 0, 0, 1, 0, 0, 0.5, 0.75, 0, 0, 1, 0],
  scales: [2, 2, 2],
};

/** how far a joint is moved, turned and scaled in rest, and a matrix that changes nothing */
const REST = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const SURFACE: Surface = {
  pictures: { colour: 0 },
  tint: [1, 1, 1, 1],
  rough: 1,
  metal: 0,
  relief: 1,
  glow: [0, 0, 0],
  isPainted: false,
  look: "solid",
  cut: 0.5,
  isOneSided: true,
};

const BOUNDS = { low: [-1, 0, -1], high: [1, 3, 1] };

/** the files of the model by their names, and its table */
export function makeSmallModel(changes: Partial<LightModel> = {}) {
  const [first, later] = LISTS.map(packList);
  const clip = packClip();
  const model: LightModel = {
    format: FORMAT,
    key: "pole",
    glbSize: 1000,
    files: { shape: "shape.1.bin", etc: "etc.1.bin", bc: "bc.1.bin", clips: "clips.1.bin" },
    scale: 1,
    place: [0, 0, 0, 1],
    spot: [0, 0, 1],
    lists: [
      { from: 0, to: 0, vertices: VERTICES[0], indices: LISTS[0].indices.length },
      { from: 0, to: later.length, vertices: VERTICES[1], indices: LISTS[1].indices.length },
    ],
    parts: [partOf([6, 9])],
    hidden: [],
    joints: [
      { name: "root", parent: -1 },
      { name: "top", parent: 0 },
    ],
    moving: [0, 1],
    surfaces: [SURFACE],
    colours: [{ id: "", surfaces: [0], paints: [] }],
    pictures: {
      ...{ sides: [1024], hasAlpha: [0], cuts: [0], tails: { etc: 0, bc: 0 } },
      ...{ levels: { etc: [], bc: [] }, finest: [] },
    },
    clips: [
      { name: "idle", from: 0, to: clip.packed.length, size: clip.size, frameCount: 3 } as const,
    ].map((one) => ({ ...one, frameTime: 1 / 30, standing: BOUNDS, hanging: BOUNDS })),
    rest: { standing: BOUNDS, hanging: BOUNDS },
    ...changes,
  };
  const files = new Map([
    ["model.bin", packModel(model, first)],
    ["shape.1.bin", later],
    ["clips.1.bin", clip.packed],
  ]);
  return { model, files };
}

/** a part with so many corners in each list, 1 m wide, that is off by less from list to list */
export function partOf(corners: number[], copies?: number[][]): LightPart {
  return {
    name: "Pole",
    runs: corners.map((count) => [0, count, 0]),
    errors: corners.map((_, list) => (list === corners.length - 1 ? 0 : 0.1 / 4 ** list)),
    span: 1,
    box: [-0.5, -0.5, -0.5, 0.5, 0.5, 0.5],
    copies,
  };
}

function verticesOf(from: number, to: number) {
  const size = VERTEX_BYTES.jointed;
  return Uint8Array.from({ length: (to - from) * size }, (_, i) => ((from * size + i) * 37) & 255);
}

function packModel(model: LightModel, first: Buffer) {
  const text = Buffer.from(JSON.stringify(model));
  const rests = Buffer.from(Float32Array.from(model.joints.flatMap(() => REST)).buffer);
  const table = Buffer.alloc(4 + Math.ceil(text.length / 4) * 4 + rests.length);
  table.writeUInt32LE(text.length);
  text.copy(table, 4);
  rests.copy(table, table.length - rests.length);
  const packed = deflateRawSync(table);

  const header = Buffer.alloc(HEADER_BYTES);
  [MAGIC, table.length, packed.length, first.length].forEach((value, i) => {
    header.writeUInt32LE(value, i * 4);
  });
  return Buffer.concat([header, packed, first]);
}

/** each byte of a vertex beside the same one of the next, as the difference to it; the same with the indices, which
 *  say how far they are behind the first vertex that was not named yet */
function packList({ vertices, indices }: ListSketch, list: number) {
  const stride = VERTEX_BYTES.jointed;
  const count = vertices.length / stride;
  const planes = Array.from({ length: vertices.length }, (_, i) => {
    const [place, vertex] = [Math.floor(i / count), i % count];
    const before = vertex > 0 ? vertices[(vertex - 1) * stride + place] : 0;
    return (vertices[vertex * stride + place] - before) & 255;
  });

  let next = list > 0 ? VERTICES[list - 1] : 0;
  const behind = indices.map((vertex) => {
    const back = next - vertex;
    next += Number(back === 0);
    return back;
  });
  const bytes = [0, 8, 16].flatMap((shift) => behind.map((back) => (back >> shift) & 255));
  return deflateRawSync(Buffer.from([...planes, ...bytes]));
}

/** the first joint stays as it is; for the second its moves and turns change, and its size is another one than in
 *  rest */
function packClip() {
  const kinds = Buffer.from([0, 0b01_10_10, 0, 0]);
  const step = 1 / 1024;
  const numbers = Float32Array.of(...[0, step], ...[0, step], ...[0, step], ...MOTION.scales);
  const steps = [
    ...columnsOf(MOTION.translations, 3).map((column) => column.map((value) => value / step)),
    ...columnsOf(MOTION.rotations, 4).map((column) =>
      column.map((value) => ((value + 1) * TURN_STEPS) / 2),
    ),
  ];
  const changes = steps.flatMap((column) =>
    column.map((value, frame) => (value - (column[frame - 1] ?? 0)) & 0xffff),
  );
  const [low, high] = [0, 8].map((shift) =>
    Buffer.from(changes.map((value) => (value >> shift) & 255)),
  );
  const plain = Buffer.concat([kinds, Buffer.from(numbers.buffer), low, high]);
  return { packed: deflateRawSync(plain), size: plain.length };
}

const columnsOf = (values: number[], width: number) =>
  Array.from({ length: width }, (_, k) => values.filter((_value, i) => i % width === k));
