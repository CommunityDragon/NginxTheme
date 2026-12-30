// A painted map, whose light is a picture: how its files are read and what is drawn of it in which order, with two
// pieces that are written here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { finishedFile } from "../../src/extensions/map/state/saved.ts";
import { createPaintedPlan, Style, shadersFor } from "../../src/lib/tiles/painted-plan.ts";
import { PAINTED_OFFSETS, UNLIT, Wear } from "../../src/lib/tiles/protocol.ts";
import { createShelf } from "../../src/lib/tiles/shelf.ts";
import { strengthenAlpha } from "../../src/workers/tiles/alpha.ts";
import { pieceBytes, roomForPieces, unpackPiece } from "../../src/workers/tiles/piece.ts";
import { readTree } from "../../src/workers/tiles/tree-file.ts";
import { ByteWriter } from "../byte-writer.ts";

const ROW_BYTES = 64;
const STEP = 1 / 512;
const NOTHING = 0xffff;

/** a triangle: how it looks, its picture, and where nothing else is said no light and no mesh */
interface Triangle {
  look: number;
  picture: number;
  light?: number;
  mesh?: number;
}

/** the pictures: a floor, leaves, a decal, a glow, and the light of all */
const PICTURES = [
  { hasAlpha: 0, cut: 0, wear: Wear.endsAcross, color: 0 },
  { hasAlpha: 1, cut: 40, wear: Wear.twoSided, color: 1 },
  { hasAlpha: 1, cut: 0, wear: Wear.decal, color: 0 },
  { hasAlpha: 1, cut: 0, wear: Wear.adds, color: 0 },
  { hasAlpha: 1, cut: 0, wear: 0, color: 0 },
];
const PIECES: Triangle[][] = [
  [
    { look: 0, picture: 0, light: 4 },
    { look: 0, picture: 0 },
    { look: 2, picture: 1 },
    { look: 2, picture: 1 },
    { look: 2, picture: 2, mesh: 0 },
    { look: 2, picture: 3, mesh: 1 },
    { look: 2, picture: 3, mesh: 2 },
  ],
  [{ look: 0, picture: NOTHING }],
];

const isLit = (triangles: Triangle[]) => triangles.some(({ light }) => light !== undefined);

/** a triangle a metre large for each, one beside the other */
function writePiece(triangles: Triangle[]) {
  const rows = triangles.flatMap(({ picture, light = NOTHING, mesh = NOTHING }, i) =>
    [0, 1, 2].map((corner) => {
      const place = [i + (corner === 1 ? 1 : 0), 0, corner === 2 ? 1 : 0].map((at) => at / STEP);
      const spot = [corner === 1 ? 65535 : 0, corner === 2 ? 65535 : 0];
      const all = [...place, picture, ...spot, mesh, 0x80ff];
      return [
        ...new Uint8Array(
          Uint16Array.from(isLit(triangles) ? [...all, light, ...spot] : all).buffer,
        ),
      ];
    }),
  );
  const file = new ByteWriter().add(Int32Array.of(0, 0, 0).buffer);
  for (let place = 0; place < rows[0].length; place += 1) {
    const plane = rows.map((row) => row[place]);
    file.bytes(...plane.map((value, i) => (value - (plane[i - 1] ?? 0)) & 255));
  }
  // each corner is a new vertex
  return new Uint8Array(file.bytes(...rows.flatMap(() => [0, 0])).done());
}

function writeTree() {
  const table = new ByteWriter();
  for (const triangles of PIECES) {
    const looks = [0, 1, 2].map((look) => triangles.filter((one) => one.look === look).length);
    table
      .floats(0, 0, 0, triangles.length, 1, 1, 0, 0, 0, 1)
      .words(0, 100, 0)
      .shorts(triangles.length * 3)
      .bytes(0, isLit(triangles) ? 1 : 0)
      .shorts(...looks, 0);
  }
  for (const { hasAlpha, cut, wear, color } of PICTURES) {
    table
      .shorts(64)
      .bytes(hasAlpha, cut)
      .words(...new Array(12).fill(0))
      .bytes(wear, 0)
      .shorts(color)
      .words(0, 0);
  }
  const about = {
    format: 2,
    bounds: { low: [0, 0, 0], high: [9, 1, 1] },
    step: STEP,
    files: { pieces: "pieces.bin" },
    trees: [
      { root: 0, isDistant: false, mask: 0b101 },
      { root: 1, isDistant: false, mask: 0b010 },
    ],
    light: { scale: 2, sun: [1, 1, 1], direction: [0, 1, 0] },
    colors: [
      [1, 1, 1, 0.5, 0.5, 0.5],
      [1, 0.5, 1, 0.5, 0.7, 0.5],
    ],
    centres: [
      [0, 0, 0],
      [5, 0, 0],
      [50, 0, 0],
    ],
    modes: [{ layer: 1, pit: 1 }],
    first: 1000,
    tails: {},
    counts: { pieces: PIECES.length, pictures: PICTURES.length },
    tables: { pieces: 0, pictures: 0 },
  };
  const room = Math.ceil((JSON.stringify(about).length + 20) / 4) * 4;
  about.tables = { pieces: 8 + room, pictures: 8 + room + PIECES.length * ROW_BYTES };
  return new ByteWriter()
    .text("MTIL", 4)
    .words(room)
    .text(JSON.stringify(about).padEnd(room), room)
    .add(table.done())
    .done();
}

const { tree, pieces } = readTree(writeTree());

function unpack(piece: number) {
  const shape = {
    vertexCount: tree.vertices[piece],
    looks: pieces.looks.subarray(piece * 3, piece * 3 + 3),
    step: pieces.steps[piece],
    uvLow: [0, 0],
    uvSize: 1,
    plain: PICTURES.length,
    painted: {
      vertexBytes: tree.painted?.vertexBytes ?? 0,
      isLit: pieces.areLit?.[piece] === 1,
    },
  };
  const bytes = writePiece(PIECES[piece]);
  assert.equal(bytes.length, pieceBytes(shape));
  return { piece, ...unpackPiece(bytes, shape, new ArrayBuffer(roomForPieces(tree))) };
}

test("the tree of a painted map says what each picture wears and when a tree shows", () => {
  assert.deepEqual(
    tree.tops.map(({ states }) => states),
    [0b101, 0b010],
  );
  assert.deepEqual([...(tree.pictures.wears ?? [])], [1, 4, 16, 32, 0]);
  assert.deepEqual([...(tree.pictures.colors ?? [])], [0, 1, 0, 0, 0]);
  assert.equal(tree.painted?.vertexBytes, 20);
  assert.equal(tree.painted?.centres.length, 9);
  // five of eight triangles are seen through
  assert.equal(tree.painted?.timesDrawn, 1 + 5 / 8);
  assert.deepEqual(tree.painted?.about.modes, [{ layer: 1, pit: 1 }]);
});

test("a painted piece says its light and its mesh for each run", () => {
  const { runs, coat, spans, vertices, indices } = unpack(0);
  const runOf = (run: number) => [...runs.subarray(run * 4, run * 4 + 4)];
  // the picture, the look, the first corner and how many: two triangles that differ in nothing are one run
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(runOf), [
    [0, 0, 0, 3],
    [0, 0, 3, 3],
    [1, 2, 6, 6],
    [2, 2, 12, 3],
    [3, 2, 15, 3],
    [3, 2, 18, 3],
  ]);
  assert.deepEqual([...(coat?.lights ?? [])], [4, UNLIT, UNLIT, UNLIT, UNLIT, UNLIT]);
  assert.deepEqual([...(coat?.centres ?? [])].slice(3), [0, 1, 2]);
  assert.ok(Math.abs(spans[0] - 1) < 0.01);
  assert.ok(Math.abs((coat?.lightSpans[0] ?? 0) - 1) < 0.01);
  assert.equal(coat?.lightSpans[1], 0);
  assert.deepEqual([...indices.subarray(0, 4)], [0, 1, 2, 3]);

  const view = new DataView(vertices.buffer);
  assert.equal(view.getUint16(20 + PAINTED_OFFSETS.lightUv, true), 65535);
  assert.equal(view.getUint16(PAINTED_OFFSETS.lightPicture, true), 4);
  assert.equal(view.getUint16(PAINTED_OFFSETS.facing, true), 0x80ff);
});

test("a piece without light has none in a map that has some", () => {
  const { runs, coat, vertices } = unpack(1);
  assert.deepEqual([...runs], [PICTURES.length, 0, 0, 3]);
  assert.deepEqual([...(coat?.lights ?? [])], [UNLIT]);
  assert.equal(vertices.length, 3 * 20);
});

test("a painted map is drawn in order: what hides, decals, soft edges, and glows from far to near", () => {
  const shelf = createShelf(2, { pages: 4, first: 0, weightOf: () => 0, vertexBytes: 20 });
  shelf.add(unpack(0));
  shelf.add(unpack(1));
  const plan = createPaintedPlan(shelf, 100, tree);
  const drawn = { items: Uint32Array.of(0, 1), count: 2 };
  plan.make(drawn, Uint8Array.of(0, 1, 1, 1, 2, 0), [0, 0, 0]);
  assert.equal(plan.total(), 24);

  const { solid, decals, soft, sheets } = plan.lists();
  const has = (style: number, bits: number) => (style & bits) === bits;
  assert.deepEqual(
    solid.map(({ count }) => count),
    [3, 3, 3],
  );
  assert.ok(solid.some(({ style, light }) => has(style, Style.lit) && light === 2));
  assert.ok(solid.some(({ style }) => has(style, Style.bare)));
  assert.equal(soft.length, 1);
  assert.ok(has(soft[0].style, Style.clear | Style.overlaid | Style.twoSided));
  assert.deepEqual([soft[0].texture, soft[0].count], [1, 6]);
  assert.ok(has(decals[0].style, Style.decal));

  // both glows are drawn alike, so they are one call, and the one that is farther away comes first
  assert.deepEqual(
    sheets.map(({ count }) => count),
    [6],
  );
  const { pages } = shelf.get(0) ?? { pages: [0] };
  assert.equal(plan.indices[sheets[0].start], pages[0] * 256 + 18);
  plan.make(drawn, Uint8Array.of(0, 1, 1, 1, 2, 0), [50, 0, 0]);
  assert.equal(plan.indices[plan.lists().sheets[0].start], pages[0] * 256 + 15);
});

test("a painted map gets the shaders that it can need, and no others", () => {
  const styles = shadersFor(tree);
  assert.ok(styles.includes(0));
  assert.ok(styles.includes(Style.lit));
  assert.ok(styles.includes(Style.bare));
  assert.ok(styles.includes(Style.clear | Style.overlaid));
  assert.ok(!styles.some((style) => (style & Style.onGround) !== 0));
});

test("the file of a map has the version that shows", () => {
  const layers = [
    { bit: 1, text: "base" },
    { bit: 2, text: "infernal" },
  ];
  const pits = [
    { bit: 1, text: "pit_base" },
    { bit: 4, text: "pit_tunnel" },
  ];
  const map = {
    id: "map11/base_srx",
    choices: { layers, pits, start: { layer: 1, pit: 1 } },
    ground: { low: [0, 0], high: [1, 1], height: 0, far: 1 },
    isEmpty: false,
  };
  const fileOf = (layer: number, pit: number, hasFigures: boolean) =>
    finishedFile("/lol/latest/", map, { layers: { layer, pit }, hasFigures });
  const plain = "/lol/latest/cdragon/models/maps/map11/base_srx.glb";
  assert.equal(fileOf(1, 1, true), plain);
  assert.equal(fileOf(2, 4, false), `${plain}?layer=infernal&pit=tunnel&figures=none`);
});

test("a level that is stored fainter than it is gets as strong as its most solid spot", () => {
  // two blocks for a computer: the strongest and the weakest alpha come first
  const computer = new Uint8Array(32);
  computer.set([100, 50, 7], 0);
  computer.set([40, 40, 9], 16);
  assert.equal(strengthenAlpha(computer, "bc"), 2.55);
  assert.deepEqual([...computer.subarray(0, 3)], [255, 127, 7]);
  assert.deepEqual([...computer.subarray(16, 19)], [102, 102, 9]);
  // what is solid stays as it is
  assert.equal(strengthenAlpha(computer, "bc"), 1);

  // for a phone: the middle, and how wide the steps are
  const phone = new Uint8Array(32);
  phone.set([85, (0 << 4) | 11], 0);
  phone.set([40, (2 << 4) | 11], 16);
  assert.equal(strengthenAlpha(phone, "etc"), 3);
  assert.deepEqual([...phone.subarray(0, 2)], [255, 11]);
  assert.deepEqual([...phone.subarray(16, 18)], [120, (6 << 4) | 11]);

  const faint = Uint8Array.from({ length: 16 }, () => 50);
  assert.equal(strengthenAlpha(faint, "bc", 2), 2);
  assert.equal(faint[0], 100);
});
