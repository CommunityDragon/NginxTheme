// Messages between a map that is drawn from tiles (reader.ts) and its worker, which
// fetches and unpacks the pieces. The files are described in ARCHITECTURE.md, "Map tiles".
import type { Box } from "../../lib/scene/sight.ts";

/** how the graphics card gets the pictures: as blocks that it reads as they are (phones have one kind,
 *  computers the other), or as plain colours where it knows neither */
export type BlockKind = "etc" | "bc" | "plain";

export type TilesRequest =
  /** `layers` is how many pictures of one size the card takes together */
  | { type: "open"; folder: string; blocks: BlockKind; layers: number }
  /** what is missing now, the most important first (wishes below); it takes the place of the last list.
   *  `received` is how many pieces and pictures have arrived so far: the ones after them are on their way */
  | { type: "wish"; wishes: Uint32Array; received: number }
  /** the page has done with what a piece or a picture came in */
  | { type: "spent"; buffer: ArrayBuffer }
  /** where one can stand, and what is seen from there */
  | { type: "walk" };

export type TilesReply =
  | { type: "tree"; tree: Tree }
  | { type: "tails"; tails: Tail[] }
  | ({ type: "piece" } & Piece)
  | ({ type: "picture" } & Picture)
  | { type: "walk"; walk: Walkable }
  /** how much of what a map needs to stand has arrived, 0 to 1 */
  | { type: "progress"; share: number }
  /** the map cannot be read; `isMissing` when it has no tiles */
  | { type: "failed"; isMissing: boolean };

// ---- wishes ----

/** a wish is the number of a piece, or this and a picture with the level it should have */
const IS_PICTURE = 0x80000000;
const LEVEL_BITS = 4;

export const pictureWish = (picture: number, level: number) =>
  (IS_PICTURE | (picture << LEVEL_BITS) | level) >>> 0;

export const readWish = (wish: number) =>
  wish >= IS_PICTURE
    ? {
        picture: (wish & ~IS_PICTURE) >>> LEVEL_BITS,
        level: wish & ((1 << LEVEL_BITS) - 1),
      }
    : { piece: wish };

// ---- the pieces ----

/** a vertex: its place in the piece (3 of 16 bits), its picture (16), where on that it is (2 of 16) and its
 *  light (3 bytes, as the screen wants them) */
export const VERTEX_BYTES = 16;
export const VERTEX_OFFSETS = { place: 0, uv: 8, light: 12 };

/** some triangles of a piece with the same picture and look */
export const RUN_NUMBERS = 4;
export const LOOKS = ["solid", "cut", "clear"] as const;

export interface Piece {
  piece: number;
  /** both lie in one buffer, which goes back to the worker */
  vertices: Uint8Array<ArrayBuffer>;
  indices: Uint16Array<ArrayBuffer>;
  /** where its vertices are: x, y, z and the size of a step; then the lowest u and v and how far they go */
  frame: Float32Array<ArrayBuffer>;
  /** RUN_NUMBERS each: the picture, the look, the first index and how many */
  runs: Uint32Array<ArrayBuffer>;
  /** how many metres of the map the picture of each run covers */
  spans: Float32Array<ArrayBuffer>;
  /** the lowest and the highest corner of each run: x, y and z of both */
  boxes: Float32Array<ArrayBuffer>;
  /** of a painted map */
  coat?: Coat;
}

/** what is known of all pieces from the start. Lists have a place for each piece */
export interface Tree {
  bounds: Box;
  /** the pieces at the top. The far scenery has a tree of its own */
  tops: Top[];
  /** the box around a piece and all below it: the lowest x, y and z, then the highest */
  boxes: Float32Array;
  /** how far a piece is from the finest shape, in metres; never less than one below it */
  errors: Float32Array;
  /** the first of the two pieces below, 0 for none */
  children: Uint32Array;
  triangles: Uint16Array;
  vertices: Uint16Array;
  /** so many pieces come first and stay: they stand in for all others */
  first: number;
  /** what hides behind walls is known for these pieces, and with them for all below */
  groups: Uint32Array;
  pictures: PictureTable;
  /** for a map whose light is a picture */
  painted?: Painted;
}

export interface Top {
  piece: number;
  isDistant: boolean;
  /** a bit for each state of the map in which this shows; without it, it always does */
  states?: number;
}

// ---- the pictures ----

/** the largest level that lies in a tail, and the smallest one */
export const TAIL_SIDE = 32;
export const SMALLEST_SIDE = 4;

export interface PictureTable {
  /** pictures are as wide as high, a power of two */
  sides: Uint16Array;
  hasAlpha: Uint8Array;
  /** a picture with holes is there from so much alpha on, 0 to 255 */
  cuts: Uint8Array;
  /** of a painted map: how each picture is worn (`Wear`), and its row in the table of colours */
  wears?: Uint8Array;
  colors?: Uint16Array;
}

/** the small levels of all pictures of one kind, which stay on the card */
export interface Tail {
  hasAlpha: boolean;
  /** the picture of each layer */
  pictures: number[];
  /** the levels from TAIL_SIDE down, each with all layers one after the other, in one buffer */
  levels: Uint8Array<ArrayBuffer>[];
}

export interface Picture {
  picture: number;
  side: number;
  /** from this side down to SMALLEST_SIDE, in one buffer, which goes back to the worker */
  levels: Uint8Array<ArrayBuffer>[];
}

/** stands for the picture of what has only light on it: the one after the last */
export const plainPicture = ({ sides }: PictureTable) => sides.length;

// ---- painted maps ----
//
// The light of some maps is a picture too, as finer than their triangles. Their pieces are worn in more ways, and a
// map has several states: each of its trees says in which of them it shows. ARCHITECTURE.md, "Map tiles".

/** the bits of how a picture is worn: it ends at its edges across and down, shows from both sides, takes the colours
 *  of the ground under it, lies on other triangles, and adds to or darkens what is behind it */
export const Wear = {
  endsAcross: 1,
  endsDown: 2,
  twoSided: 4,
  onGround: 8,
  decal: 16,
  adds: 32,
  darkens: 64,
} as const;

/** what a painted map has besides its trees */
export interface Painted {
  /** 16 for each vertex, or more where a picture has its light */
  vertexBytes: number;
  /** what one sees through is drawn twice (painted-renderer.ts): how many times that makes for a triangle, 1 to 2 */
  timesDrawn: number;
  /** a light picture counts so many times, and where its alpha is the sun shines from this direction. The sun and
   *  the way a triangle faces are both in the space of the game, whose x goes the other way */
  light: { scale: number; sun: number[]; direction: number[] };
  /** a tint and an overlay for each row, red, green and blue of both */
  colors: Float32Array;
  /** the middles of the meshes that one sees through, x, y and z in metres: by them they are sorted */
  centres: Float32Array;
  /** what else the file says about the map, for who shows it */
  about: Record<string, unknown>;
}

/** what the runs of a painted piece have besides */
export interface Coat {
  /** the picture with the light of each run, UNLIT for none */
  lights: Uint16Array<ArrayBuffer>;
  /** how many metres that covers */
  lightSpans: Float32Array<ArrayBuffer>;
  /** the middle of its mesh, for what one sees through */
  centres: Uint16Array<ArrayBuffer>;
}

export const UNLIT = 0xffff;

/** where a vertex of a painted map has what else it has: the picture of its light, which way it faces, and where it
 *  is on that picture. Only the way it faces is there where nothing is lit */
export const PAINTED_OFFSETS = { lightPicture: 12, facing: 14, lightUv: 16 };
export const LIT_VERTEX_BYTES = 20;

// ---- walking ----

/** the heights of the floors are exact to this many metres */
export const HEIGHT_STEP = 0.01;

/** the floors of a map, over squares, and what is in the way of the eye, in cubes */
export interface Levels {
  low: number[];
  /** the side of a square, and how many there are along x and z */
  cell: number;
  squares: number[];
  /** where the floors of each square start in the list of all heights; they end where the next square's start */
  starts: Uint32Array;
  /** in steps of HEIGHT_STEP metres over `lowest` */
  heights: Uint16Array;
  lowest: number;
  /** the height that most of the floor has; undefined for a map without floors */
  usual: number | undefined;
  /** the side of a cube, and how many there are along x and z; 64 lie on each other */
  cube: number;
  piles: number[];
  /** a bit for each cube: the lower half of a pile, then the upper one */
  filled: Uint32Array;
}

/** which groups of pieces somebody sees, by where they stand */
export interface Views {
  low: number[];
  /** the side of a cell, and how many there are along x, y and z */
  cell: number;
  grid: number[];
  /** the set of each cell; in set 0 everything shows */
  cells: Uint16Array;
  /** a bit for each group, set after set */
  sets: Uint32Array;
}

export interface Walkable {
  levels: Levels;
  views: Views;
}
