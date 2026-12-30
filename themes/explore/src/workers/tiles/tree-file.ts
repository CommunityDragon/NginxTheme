// Reads tree.bin, the table of all pieces and pictures of a map. The page gets what it needs to choose
// (`Tree`); where things lie in the large files stays with the worker.
import { FormatError } from "../../lib/scene/bytes.ts";
import type { Tree } from "../../lib/tiles/protocol.ts";
import { type PaintedDescription, readPainted } from "./painted-tree.ts";

/** "MTIL" */
const MAGIC = 0x4c49544d;
const FORMAT = 1;
/** a map whose light is a picture */
const PAINTED_FORMAT = 2;
const HEADER_BYTES = 8;
const ROW_BYTES = 64;
/** where a row of the pieces has what */
const PIECE = { error: 24, uvLow: 28, uvSize: 36, offset: 40, size: 44, child: 48 };
const PIECE_COUNTS = { vertices: 52, stepShift: 54, looks: [56, 58, 60] };
/** where a row of the pictures has what */
const PICTURE = { side: 0, hasAlpha: 2, cut: 3, etc: 4, bc: 28 };
/** the levels that lie outside the tails: 64 to 1024 px, and where the last one ends */
const OFFSETS = 6;

interface Description {
  format: number;
  bounds: Tree["bounds"];
  step: number;
  files: { pieces: string; etc?: string; bc?: string; walk?: string };
  trees: { root: number; isDistant: boolean }[];
  groups?: number[];
  /** the bytes of the first pieces */
  first: number;
  /** the bytes of the packed tails */
  tails: { etc?: number; bc?: number };
  counts: { pieces: number; pictures: number };
  tables: { pieces: number; pictures: number };
}

/** where the pieces lie and how they are packed */
export interface PieceFiles {
  offsets: Uint32Array;
  sizes: Uint32Array;
  /** how many triangles of each look, three for each piece */
  looks: Uint16Array;
  /** the size of a step, in metres */
  steps: Float32Array;
  /** the lowest u and v and how far they go, three for each piece */
  uvs: Float32Array;
  /** of a painted map: whether some of a piece has light of its own */
  areLit?: Uint8Array;
}

export interface TreeFile extends Pick<Description, "files" | "first" | "tails"> {
  tree: Tree;
  pieces: PieceFiles;
  /** where the large levels of each picture start in either file */
  levels: { etc: Uint32Array; bc: Uint32Array };
}

export function readTree(buffer: ArrayBuffer): TreeFile {
  const view = new DataView(buffer);
  if (buffer.byteLength < HEADER_BYTES || view.getUint32(0, true) !== MAGIC) {
    throw new FormatError("not a tree of map tiles");
  }
  const text = new Uint8Array(buffer, HEADER_BYTES, view.getUint32(4, true));
  const about = JSON.parse(new TextDecoder().decode(text)) as Description;
  if (about.format !== FORMAT && about.format !== PAINTED_FORMAT) {
    throw new FormatError(`map tiles of format ${about.format}`);
  }

  const { vertices, triangles, boxes, errors, children, ...pieces } = readPieces(view, about);
  const { sides, hasAlpha, cuts, levels } = readPictures(view, about);
  const { files, first, tails, bounds, trees, groups = [] } = about;
  const later = pieces.offsets.findIndex((offset, piece) => offset + pieces.sizes[piece] > first);
  const tree: Tree = {
    bounds,
    tops: trees.map(({ root, isDistant }) => ({ piece: root, isDistant })),
    boxes,
    errors,
    children,
    triangles,
    vertices,
    first: later < 0 ? about.counts.pieces : later,
    groups: Uint32Array.from(groups),
    pictures: { sides, hasAlpha, cuts },
  };
  if (about.format === PAINTED_FORMAT) {
    const { counts, tables } = about;
    const { painted, tops, worn, areLit } = readPainted(
      view,
      about as Description & PaintedDescription,
      { ...tables, counts, rowBytes: ROW_BYTES, looks: pieces.looks },
    );
    Object.assign(tree, { painted, tops });
    Object.assign(tree.pictures, worn);
    return { tree, files, first, tails, pieces: { ...pieces, areLit }, levels };
  }
  return { tree, files, first, tails, pieces, levels };
}

function readPieces(view: DataView, { counts: { pieces: count }, tables, step }: Description) {
  const table = {
    boxes: new Float32Array(count * 6),
    errors: new Float32Array(count),
    children: new Uint32Array(count),
    triangles: new Uint16Array(count),
    vertices: new Uint16Array(count),
    offsets: new Uint32Array(count),
    sizes: new Uint32Array(count),
    looks: new Uint16Array(count * 3),
    steps: new Float32Array(count),
    uvs: new Float32Array(count * 3),
  };
  for (let piece = 0; piece < count; piece += 1) {
    const row = tables.pieces + piece * ROW_BYTES;
    for (let k = 0; k < 6; k += 1) {
      table.boxes[piece * 6 + k] = view.getFloat32(row + k * 4, true);
    }
    table.errors[piece] = view.getFloat32(row + PIECE.error, true);
    table.uvs[piece * 3] = view.getFloat32(row + PIECE.uvLow, true);
    table.uvs[piece * 3 + 1] = view.getFloat32(row + PIECE.uvLow + 4, true);
    table.uvs[piece * 3 + 2] = view.getFloat32(row + PIECE.uvSize, true);

    table.offsets[piece] = view.getUint32(row + PIECE.offset, true);
    table.sizes[piece] = view.getUint32(row + PIECE.size, true);
    table.children[piece] = view.getUint32(row + PIECE.child, true);
    table.vertices[piece] = view.getUint16(row + PIECE_COUNTS.vertices, true);
    table.steps[piece] = step * 2 ** view.getUint8(row + PIECE_COUNTS.stepShift);
    PIECE_COUNTS.looks.forEach((place, look) => {
      const triangles = view.getUint16(row + place, true);
      table.looks[piece * 3 + look] = triangles;
      table.triangles[piece] += triangles;
    });
  }
  return table;
}

function readPictures(view: DataView, { counts: { pictures: count }, tables }: Description) {
  const table = {
    sides: new Uint16Array(count),
    hasAlpha: new Uint8Array(count),
    cuts: new Uint8Array(count),
    levels: { etc: new Uint32Array(count * OFFSETS), bc: new Uint32Array(count * OFFSETS) },
  };
  for (let picture = 0; picture < count; picture += 1) {
    const row = tables.pictures + picture * ROW_BYTES;
    table.sides[picture] = view.getUint16(row + PICTURE.side, true);
    table.hasAlpha[picture] = view.getUint8(row + PICTURE.hasAlpha);
    table.cuts[picture] = view.getUint8(row + PICTURE.cut);
    for (let k = 0; k < OFFSETS; k += 1) {
      const at = picture * OFFSETS + k;
      table.levels.etc[at] = view.getUint32(row + PICTURE.etc + k * 4, true);
      table.levels.bc[at] = view.getUint32(row + PICTURE.bc + k * 4, true);
    }
  }
  return table;
}

/** where the packed levels of a picture lie, from 64 px up to the level of so many steps above that: one more
 *  number than there are levels */
export const levelsOf = (levels: Uint32Array, picture: number, top: number) =>
  levels.subarray(picture * OFFSETS, picture * OFFSETS + top + 2);
