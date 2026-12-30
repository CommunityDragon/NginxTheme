// A small map of tiles for the tests, written like the real ones: a floor of hills, 64 m wide, cut in two again and
// again, and some scenery far away.
import { deflateRawSync } from "node:zlib";
import type { Box } from "../../src/lib/scene/sight.ts";
import { ByteWriter } from "../byte-writer.ts";

const STEP = 1 / 256;
const ROW_BYTES = 64;
/** the near tree is cut in two so many times */
const DEEPEST = 5;
/** a piece of any size has so many squares along each side */
const SQUARES = 8;
const HALF = 32;
const NO_PICTURE = 0xffff;

/** the pictures: the side, whether it has alpha, and how much of that a pixel needs */
export const PICTURES = [
  { side: 256, hasAlpha: false, cut: 0 },
  { side: 64, hasAlpha: true, cut: 85 },
  { side: 32, hasAlpha: false, cut: 0 },
  { side: 128, hasAlpha: false, cut: 0 },
];

interface PieceSketch {
  low: number[];
  high: number[];
  depth: number;
  isDistant: boolean;
  child: number;
}

/** a corner of a triangle as the file has it: x, y and z in steps from the origin, the picture, and u and v */
export interface Corner {
  place: number[];
  picture: number;
  onPicture: number[];
  light: number[];
}

/** all pieces, the ones at the top first and each two below one next to each other */
export function sketchPieces(): PieceSketch[] {
  const pieces: PieceSketch[] = [
    { low: [-HALF, -HALF], high: [HALF, HALF], depth: 0, isDistant: false, child: 0 },
    { low: [200, 200], high: [264, 264], depth: 0, isDistant: true, child: 0 },
  ];
  for (const piece of pieces) {
    const { low, high, depth, isDistant } = piece;
    if (depth === (isDistant ? 1 : DEEPEST)) {
      continue;
    }
    piece.child = pieces.length;
    const along = depth % 2;
    const middle = (low[along] + high[along]) / 2;
    const cut = (corner: number[]) => corner.map((value, k) => (k === along ? middle : value));
    pieces.push(
      { low, high: cut(high), depth: depth + 1, isDistant, child: 0 },
      { low: cut(low), high, depth: depth + 1, isDistant, child: 0 },
    );
  }
  return pieces;
}

const heightAt = (x: number, z: number) => 4 + 2 * Math.sin(x / 5) * Math.cos(z / 7);

/** the picture and the look of a square: most is solid, some has holes, some is glass, some has no picture */
function wearOf(square: number) {
  const looks = [
    { look: 0, picture: 0 },
    { look: 0, picture: 3 },
    { look: 0, picture: NO_PICTURE },
    { look: 1, picture: 1 },
    { look: 2, picture: 2 },
  ];
  return looks[square % looks.length];
}

/** the triangles of a piece, sorted as the file has them: by look, then by picture */
export function trianglesOf({ low, high }: PieceSketch) {
  const triangles: { look: number; picture: number; corners: Corner[] }[] = [];
  for (let square = 0; square < SQUARES * SQUARES; square += 1) {
    const { look, picture } = wearOf(square);
    const corner = (aside: number, ahead: number): Corner => {
      const x = low[0] + ((high[0] - low[0]) * ((square % SQUARES) + aside)) / SQUARES;
      const z = low[1] + ((high[1] - low[1]) * (Math.floor(square / SQUARES) + ahead)) / SQUARES;
      const place = [x - low[0], heightAt(x, z), z - low[1]].map((value) => value / STEP);
      return {
        place: place.map(Math.round),
        picture,
        onPicture: [aside * 65535, ahead * 65535],
        light: [100, 150, 200],
      };
    };
    const [one, two, three, four] = [corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1)];
    triangles.push(
      { look, picture, corners: [one, three, two] },
      { look, picture, corners: [two, three, four] },
    );
  }
  return triangles.sort((one, other) => one.look - other.look || one.picture - other.picture);
}

const delta = (bytes: number[]) => bytes.map((value, i) => (value - (bytes[i - 1] ?? 0)) & 255);

/** a piece as the file has it, before it is deflated */
function writePiece(piece: PieceSketch) {
  const triangles = trianglesOf(piece);
  const known = new Map<string, number>();
  const vertices: Corner[] = [];
  const behind: number[] = [];
  for (const corner of triangles.flatMap(({ corners }) => corners)) {
    const key = JSON.stringify(corner);
    const index = known.get(key) ?? vertices.length;
    behind.push(vertices.length - index);
    if (index === vertices.length) {
      known.set(key, index);
      vertices.push(corner);
    }
  }

  const rows = vertices.map(({ place, picture, onPicture, light }) => [
    ...new Uint8Array(Uint16Array.of(...place, picture, ...onPicture).buffer),
    ...light,
    0,
  ]);
  const origin = [piece.low[0] / STEP, 0, piece.low[1] / STEP];
  const file = new ByteWriter().add(Int32Array.from(origin).buffer);
  for (let place = 0; place < 16; place += 1) {
    file.bytes(...delta(rows.map((row) => row[place])));
  }
  file.bytes(...behind.map((value) => value & 255)).bytes(...behind.map((value) => value >> 8));
  return {
    bytes: new Uint8Array(file.done()),
    vertices: vertices.length,
    looks: [0, 1, 2].map((look) => triangles.filter((one) => one.look === look).length),
  };
}

/** one block of a picture again and again: a colour of its own, and half of the alpha */
function writeLevel(side: number, picture: number) {
  const { hasAlpha } = PICTURES[picture];
  const color = [0xf800, 0x07e0, 0x001f, 0xffff][picture];
  const colors = [color & 255, color >> 8, 0, 0, 0, 0, 0, 0];
  const block = hasAlpha ? [128, 128, 0, 0, 0, 0, 0, 0, ...colors] : colors;
  const count = (side / 4) ** 2;
  return Uint8Array.from({ length: count * block.length }, (_, i) => block[i % block.length]);
}

/** the file of the pictures: the tails packed together, then the large levels of each */
function writePictures() {
  const byAlpha = [false, true].flatMap((alpha) =>
    PICTURES.map((_, picture) => picture).filter((picture) => PICTURES[picture].hasAlpha === alpha),
  );
  const raw = new ByteWriter();
  for (const picture of byAlpha) {
    for (const side of [32, 16, 8, 4]) {
      raw.add(writeLevel(side, picture));
    }
  }
  const tails = deflateRawSync(new Uint8Array(raw.done()));

  const file = new ByteWriter().add(tails);
  const offsets = PICTURES.map(({ side: largest }, picture) => {
    const starts = [file.size];
    for (const side of [64, 128, 256, 512, 1024]) {
      if (side <= largest) {
        file.add(deflateRawSync(writeLevel(side, picture)));
      }
      starts.push(file.size);
    }
    return starts;
  });
  return { bytes: new Uint8Array(file.done()), tails: tails.length, offsets };
}

/** one floor everywhere, a second one over a corner of the map; who stands there sees one group only */
function writeWalk(groups: number) {
  const [across, deep] = [16, 16];
  const [cellsAcross, cellsDeep] = [32, 32];
  const first = Array.from({ length: across * deep }, (_, square) => square + 1);
  const upper = across * deep + 1;
  first[0] = upper;
  const heights = [0, ...Array.from({ length: across * deep }, () => 1), 6];
  const nexts = [0, ...Array.from({ length: across * deep }, () => 0), 1];
  const about = {
    low: [-HALF, 0, -HALF],
    cell: 4,
    squares: [across, deep],
    cube: 8,
    piles: [8, 8],
    floors: heights.length,
    grid: [cellsAcross, 4, cellsDeep],
    sets: 2,
  };
  const text = new TextEncoder().encode(JSON.stringify(about));
  const cells = Array.from({ length: cellsAcross * 4 * cellsDeep }, (_, cell) =>
    cell === 0 ? 1 : 0,
  );
  const file = new ByteWriter()
    .words(text.length)
    .text(JSON.stringify(about), Math.ceil(text.length / 4) * 4)
    .words(...first)
    .floats(...heights)
    .words(...nexts)
    .words(...Array.from({ length: 128 }, (_, half) => (half === 0 ? 1 : 0)))
    .words(...cells)
    .words(...Array.from({ length: Math.ceil(groups / 32) }, () => 0xffffffff))
    .words(1, ...Array.from({ length: Math.ceil(groups / 32) - 1 }, () => 0));
  return new Uint8Array(deflateRawSync(new Uint8Array(file.done())));
}

export interface SmallMap {
  /** the files by their names */
  files: Map<string, Uint8Array<ArrayBuffer>>;
  pieces: PieceSketch[];
  /** the pieces that the groups are */
  groups: number[];
}

const boxOf = ({ low, high }: PieceSketch): Box => ({
  low: [low[0], 0, low[1]],
  high: [high[0], 8, high[1]],
});

/** all files of the map */
export function makeSmallMap(): SmallMap {
  const pieces = sketchPieces();
  const groups = pieces.flatMap(({ depth, isDistant }, piece) =>
    depth === (isDistant ? 1 : 3) ? [piece] : [],
  );
  const pictures = writePictures();
  const packed = new ByteWriter();
  const table = new ByteWriter();
  let first = 0;
  pieces.forEach((piece, number) => {
    const { bytes, vertices, looks } = writePiece(piece);
    const deflated = deflateRawSync(bytes);
    const { low, high } = boxOf(piece);
    const error = piece.child === 0 ? 0 : 4 / 2 ** piece.depth;
    table
      .floats(...low, ...high, error, 0, 0, 1)
      .words(packed.size, deflated.length, piece.child)
      .shorts(vertices, 0, ...looks, 0);
    packed.add(deflated);
    first = number < 4 ? packed.size : first;
  });
  PICTURES.forEach(({ side, hasAlpha, cut }, picture) => {
    table
      .shorts(side)
      .bytes(hasAlpha ? 1 : 0, cut)
      .words(...pictures.offsets[picture], ...pictures.offsets[picture], 0, 0, 0);
  });

  const files = new Map([
    ["pieces.bin", new Uint8Array(packed.done())],
    ["etc.bin", pictures.bytes],
    ["bc.bin", pictures.bytes],
    ["walk.bin", writeWalk(groups.length)],
  ]);
  const about = {
    format: 1,
    bounds: boxOf(pieces[0]),
    step: STEP,
    files: { pieces: "pieces.bin", etc: "etc.bin", bc: "bc.bin", walk: "walk.bin" },
    trees: [
      { root: 0, isDistant: false },
      { root: 1, isDistant: true },
    ],
    groups,
    first,
    tails: { etc: pictures.tails, bc: pictures.tails },
    counts: { pieces: pieces.length, pictures: PICTURES.length },
    tables: { pieces: 0, pictures: 0 },
  };
  // where the tables start depends on how long the text is that says it
  const room = Math.ceil((JSON.stringify(about).length + 20) / 4) * 4;
  about.tables = { pieces: 8 + room, pictures: 8 + room + pieces.length * ROW_BYTES };
  const tree = new ByteWriter()
    .text("MTIL", 4)
    .words(room)
    .text(JSON.stringify(about).padEnd(room), room)
    .add(table.done());
  files.set("tree.bin", new Uint8Array(tree.done()));
  return { files, pieces, groups };
}
