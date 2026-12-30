// What the tree of a painted map (format 2) says besides that of any other: how its pictures are worn, its light, and
// in which states of the map each tree shows.
import type { Painted, PictureTable, Top } from "../../lib/tiles/protocol.ts";
import { LIT_VERTEX_BYTES, LOOKS, VERTEX_BYTES } from "../../lib/tiles/protocol.ts";

/** where a row of the pictures has how it is worn */
const PICTURE = { wear: 52, color: 54 };
/** the byte of a row of the pieces whose first bit says that some of it has light of its own */
const HAS_LIGHT = 55;

/** what the text of the file says besides */
export interface PaintedDescription {
  trees: { root: number; isDistant: boolean; mask?: number }[];
  light: Painted["light"];
  colors: number[][];
  centres: number[][];
}

interface Tables {
  /** where the rows start, and how long one is */
  pieces: number;
  pictures: number;
  rowBytes: number;
  counts: { pieces: number; pictures: number };
}

/** `looks` are the triangles of each look, three for each piece */
export function readPainted(
  view: DataView,
  about: PaintedDescription,
  { looks, ...tables }: Tables & { looks: Uint16Array },
) {
  const { counts, rowBytes } = tables;
  const areLit = Uint8Array.from(
    { length: counts.pieces },
    (_, piece) => view.getUint8(tables.pieces + piece * rowBytes + HAS_LIGHT) & 1,
  );
  const rowOf = (picture: number) => tables.pictures + picture * rowBytes;
  const wears = Uint8Array.from({ length: counts.pictures }, (_, picture) =>
    view.getUint8(rowOf(picture) + PICTURE.wear),
  );
  const colors = Uint16Array.from({ length: counts.pictures }, (_, picture) =>
    view.getUint16(rowOf(picture) + PICTURE.color, true),
  );

  const counted = [0, 0, 0];
  looks.forEach((count, i) => {
    counted[i % LOOKS.length] += count;
  });
  const [solid, cut, clear] = counted;

  const { trees, light, colors: rows, centres, ...rest } = about;
  const painted: Painted = {
    vertexBytes: areLit.includes(1) ? LIT_VERTEX_BYTES : VERTEX_BYTES,
    timesDrawn: 1 + clear / Math.max(1, solid + cut + clear),
    light,
    colors: Float32Array.from(rows.flat()),
    centres: Float32Array.from(centres.flat()),
    about: { ...rest },
  };
  const tops: Top[] = trees.map(({ root, isDistant, mask }) => ({
    piece: root,
    isDistant,
    states: mask,
  }));
  const worn: Pick<PictureTable, "wears" | "colors"> = { wears, colors };
  return { painted, tops, worn, areLit };
}
