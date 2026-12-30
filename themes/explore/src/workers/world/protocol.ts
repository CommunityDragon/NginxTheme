// Messages between the viewer of VALORANT's maps and 2XKO's stages (extensions/map/state/world/reader.ts) and
// its worker. The page hands over the .glb of a map and gets what the graphics card needs of it, in the order
// in which it can be used: the shape, the pictures one by one, and at last where one can stand.
import type { Box } from "../../lib/scene/sight.ts";

export interface WorldRequest {
  file: ArrayBuffer;
  pictures: PictureLimits;
  /** where people walk about: only there are floors looked for */
  area: Box;
}

export interface PictureLimits {
  /** the longest side that a picture may have */
  longest: number;
  /** so many bytes of the card they may take together */
  room: number;
}

/** sent back for each picture: the next one may come */
export const TAKEN = "taken";

export type WorldReply =
  | { type: "pack"; pack: Pack; stacks: Stack[] }
  | { type: "picture"; slot: Slot; image: ImageBitmap }
  /** all of its pictures were sent */
  | { type: "dressed" }
  | { type: "floors"; levels: Levels }
  /** the file cannot be read */
  | { type: "failed" };

// ---- the shape ----

/** a vertex: its place (3 floats), where on the picture it is (2 floats), its light (3 bytes), and which of
 *  the stack's pictures it wears (1 byte) */
export const VERTEX_BYTES = 24;
export const VERTEX_OFFSETS = { position: 0, uv: 12, light: 20 };
/** three rows of a matrix; the fourth is always 0 0 0 1 */
export const PLACE_FLOATS = 12;

/** what is drawn together: the same stack of pictures, look and distance */
export interface Lot {
  stack: number;
  look: "solid" | "cut" | "clear";
  /** it is there from so much alpha on */
  cut: number;
  /** it is one of the houses and hills far behind the map, where nobody plays */
  isDistant: boolean;
}

/** neighbours, put where they stand */
export interface Block extends Lot, Box {
  firstIndex: number;
  /** how large its things are, the largest first, and how many indices there are up to the end of each: from
   *  afar only the first ones are drawn. It is how far one reaches from its middle, by its weight */
  sizes: Float32Array;
  ends: Uint32Array;
}

/** one thing that stands in many places */
export interface Crowd extends Lot {
  firstIndex: number;
  indexCount: number;
  /** the matrices of its places, PLACE_FLOATS each */
  places: Float32Array;
  /** the ball around it at each of them: x, y, z and how far it reaches */
  balls: Float32Array;
  /** it is drawn only when it is so many times as large as others have to be */
  weight: number;
}

export interface Pack {
  vertices: Uint8Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  blocks: Block[];
  crowds: Crowd[];
}

// ---- the pictures ----

/** pictures of one size, all as wide as high */
export interface Stack {
  side: number;
  count: number;
}

/** where a picture lies */
export interface Slot {
  stack: number;
  layer: number;
}

// ---- where one can stand ----

/** the floors of a map, over squares, and what is in the way of the eye, in cubes */
export interface Levels {
  low: number[];
  /** the side of a square, and how many there are along x and z */
  cell: number;
  squares: number[];
  /** the first floor of each square, counted from 1, and for each floor the next one of its square */
  first: Uint32Array;
  heights: Float32Array;
  nexts: Uint32Array;
  /** the side of a cube, and how many there are along x and z; 64 lie on each other */
  cube: number;
  piles: number[];
  /** a bit for each cube: the lower half of a pile, then the upper one */
  filled: Uint32Array;
}
