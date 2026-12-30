// A model in its light form: what the page draws in place of the .glb, which is what one saves. The files are made
// by a job on the server and described in ARCHITECTURE.md, "Light models". Here is what stands in them, and the
// messages between the page (reader.ts) and the worker that fetches and unpacks them (workers/light-model).

import type { Track } from "../character/anm.ts";
import type { Surface } from "../scene/surface.ts";
import type { BlockKind, Picture, PictureTable, Tail } from "../tiles/protocol.ts";

/** "LITE", and the version of all that is below */
export const MAGIC = 0x4554494c;
export const FORMAT = 1;
/** MAGIC, how long the table is, how long it is packed, and how long the first list is packed, 4 bytes each */
export const HEADER_BYTES = 16;

// ---- the shape ----

/** A vertex: its place in the box of the model (3 numbers of 16 bits), where a contour goes from there (2 of 8), its
 *  place on the pictures (2 of 16), its normal (2 of 16), and for a model with joints four of them (4 of 16) with
 *  their weights (4 of 8). Directions are folded flat (`unfolded` in shaders.ts) */
export const VERTEX_OFFSETS = {
  place: 0,
  outward: 6,
  spot: 8,
  normal: 12,
  joints: 16,
  weights: 24,
};

/** without joints it ends before them */
export const VERTEX_BYTES = { still: 16, jointed: 28 };
/** an index is stored in so many bytes, and the card gets one more */
export const INDEX_BYTES = 3;
/** the largest of 16 bits */
export const STEPS = 65535;

/** A list of triangles for the whole model. All lists share the vertices: each needs only the first ones, and the
 *  shortest list the fewest */
export interface ShapeList {
  /** where it lies in its file, with the vertices that no shorter list has; the first list lies in model.bin */
  from: number;
  to: number;
  /** so many vertices are needed for it, those of the shorter lists included */
  vertices: number;
  indices: number;
}

/** a part of the model, which can be hidden and coloured by itself */
export interface LightPart {
  name: string;
  /** for each list its first index there, how many are solid, and how many after them can be seen through */
  runs: [first: number, solid: number, clear: number][];
  /** for each list how far it is from the finest shape */
  errors: number[];
  /** how large the whole of its pictures is on it, 0 for one that has only a colour */
  span: number;
  /** the lowest and the highest corner: where the joints rest in the viewer's measure, else in that of its vertices */
  box: number[];
  /** everywhere it stands, for a part of a place: 16 numbers each */
  copies?: number[][];
}

/** a joint: where it is in rest, and what brings a vertex from the model's space to it */
export const JOINT_NUMBERS = 26;

// ---- the looks ----

/** The largest levels in the files for the card. The .glb has what is finer in far fewer bytes, but it takes eight
 *  times the memory once it is open: phones get blocks as long as that makes a difference */
export const LARGEST = { etc: 512, bc: 256 };

/** a picture that is finer in the .glb than in one of the files for the card */
export interface FinestPicture {
  picture: number;
  from: number;
  to: number;
  type: string;
}

export interface LightPictures {
  sides: number[];
  hasAlpha: number[];
  cuts: number[];
  /** how long the small levels of all of them are, packed: they lie at the start of either file */
  tails: { etc: number; bc: number };
  /** where the larger levels of each start in the files, 64 pixels first: LEVELS numbers a picture */
  levels: { etc: number[]; bc: number[] };
  finest: FinestPicture[];
}

/** the levels outside the tails: 64 to 1024 pixels, and where the last one ends */
export const LEVELS = 6;

export interface LightColour {
  id: string;
  /** the surface of each part, by its number */
  surfaces: number[];
  /** what a swatch of it shows, for a model with several */
  paints: string[];
}

// ---- the motions ----

/** what a joint does, in the order in which its numbers lie in a packed motion */
export const PATHS = [
  { key: "translations", size: 3, isTurn: false },
  { key: "rotations", size: 4, isTurn: true },
  { key: "scales", size: 3, isTurn: false },
] as const;

/** the numbers of a turn go from -1 to 1 in so many steps */
export const TURN_STEPS = 8192;

/** what the camera makes room for: what is above the ground, and all of it */
export interface LightBounds {
  standing: { low: number[]; high: number[] };
  hanging: { low: number[]; high: number[] };
}

export interface LightClip extends LightBounds {
  name: string;
  from: number;
  to: number;
  /** how long it is once it is inflated */
  size: number;
  frameCount: number;
  frameTime: number;
}

// ---- the table ----

/** what is known of a model from the start */
export interface LightModel {
  format: number;
  key: string;
  /** the size of its .glb: the pictures in there can be used only while it is still the same */
  glbSize: number;
  files: { shape: string; etc: string; bc: string; clips?: string };
  /** `errors` and `span` of the parts are times this in the viewer's measure; a copy of a part brings its own with
   *  its matrix */
  scale: number;
  /** the lowest corner of the box that the vertices are in, and its size */
  place: [x: number, y: number, z: number, size: number];
  /** the same for the places on the pictures */
  spot: [u: number, v: number, size: number];
  /** the shortest first */
  lists: ShapeList[];
  parts: LightPart[];
  /** names of parts, in lower case, that are off at the start */
  hidden: string[];
  /** its joints by name, with the number of each one's parent, -1 for none; empty for a place */
  joints: { name: string; parent: number }[];
  /** the joints that vertices follow: a vertex names each by its place in here */
  moving: number[];
  surfaces: Surface[];
  colours: LightColour[];
  pictures: LightPictures;
  clips: LightClip[];
  /** of the model while nothing plays */
  rest: LightBounds;
}

/** the table as it comes from the worker, with JOINT_NUMBERS numbers for each joint: how far it is moved, turned and
 *  scaled (3, 4 and 3), and a matrix */
export interface OpenLightModel extends LightModel {
  rests: Float32Array;
  table: PictureTable;
}

// ---- messages ----

/** the .glb of a model: its path from the folder of the light files, and its size as the list of models has it */
export interface SavedFile {
  path: string;
  size: number;
}

export type LightRequest =
  /** The first message, and once more when a graphics card has lost everything: all but the pictures comes at once.
   *  `saved` is the .glb that one saves, when its pictures may be used; `clip` is the name of the animation it
   *  begins with */
  | { type: "open"; folder: string; saved: SavedFile | undefined; clip: string | undefined }
  /** the small levels of all pictures. `layers` is how many pictures of one size the card takes together */
  | { type: "tails"; blocks: BlockKind; layers: number }
  /** a list, with all shorter ones before it */
  | { type: "shape"; list: number }
  /** pictures and their levels, the most important first (`pictureWish`); it takes the place of the last list.
   *  `received` is how many have arrived so far */
  | { type: "wish"; wishes: Uint32Array; received: number }
  | { type: "spent"; buffer: ArrayBuffer }
  | { type: "clip"; clip: number };

export type LightReply =
  | { type: "model"; model: OpenLightModel }
  | ({ type: "shape" } & LightShape)
  | ({ type: "tails" } & LightTails)
  | ({ type: "picture" } & Picture)
  | ({ type: "image" } & OpenedImage)
  /** without tracks when it could not be loaded */
  | { type: "clip"; clip: number; tracks: LightTracks | undefined }
  /** how much of what the model needs to stand has arrived, 0 to 1 */
  | { type: "progress"; share: number }
  | { type: "failed"; isMissing: boolean };

/** the small levels of all pictures, and the largest side that a picture can be had in: a .glb that is not the one
 *  the light files were made from has nothing for them */
export interface LightTails {
  tails: Tail[];
  largest: number;
}

/** the vertices that a list has more than the shorter ones, and its triangles */
export interface LightShape {
  list: number;
  vertices: Uint8Array<ArrayBuffer>;
  /** short ones where they are enough */
  indices: Uint32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>;
}

/** a picture from the .glb, whose smaller levels the card makes; none when the file is not what it was */
export interface OpenedImage {
  picture: number;
  side: number;
  image: ImageBitmap | undefined;
}

/** by the number of the joint, nothing for one that stays as it is in rest. What does not change over a motion has
 *  one frame */
export type LightTracks = (Track | undefined)[];
