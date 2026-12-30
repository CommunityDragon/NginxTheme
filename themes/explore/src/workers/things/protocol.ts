// What the page and the worker for the things on a map say to each other. Each question has a number, and its answers
// have it too.
import type { Mesh } from "../../lib/character/skn.ts";

export type ThingsRequest =
  | { type: "list"; url: string; hasEffects: boolean }
  | ({ type: "still" } & StillRequest)
  | { type: "shorten"; mesh: Mesh; triangles: number };

export type ThingsReply =
  /** a part of the list. The last one is an answer of its own */
  | { type: "objects"; objects: Record<string, unknown> }
  | { type: "listed" }
  /** undefined for a figure that has nothing to show */
  | { type: "still"; still: Still | undefined }
  | { type: "shortened"; mesh: Mesh }
  | { type: "failed"; message: string };

/** a figure as it stands on a map */
export interface StillRequest {
  /** the patch's game folder: "/lol/latest/game/" */
  game: string;
  character: string;
  skin: number;
  /** the animation it stands in, "" for its own */
  idle: string;
  /** so many triangles from close by, and fewer from far away */
  triangles: number[];
  /** the longer side of its pictures, in pixels */
  side: number;
}

/** A figure that does not move: its pose is in the mesh, and what does not show is not there */
export interface Still {
  /** the mesh from close by, and shorter ones for further away. All have the same parts */
  meshes: Mesh[];
  /** for each mesh how many indices of each part let nothing through. Those come first in the part */
  solidCounts: number[][];
  /** what each part wears */
  wears: Worn[];
  /** how much larger the game shows it than its mesh is */
  scale: number;
  /** no part of it is farther than this from the spot it stands on */
  reach: number;
}

export interface Worn {
  image: ImageBitmap | undefined;
  /** its alpha does not say how see-through it is */
  isSolid: boolean;
}
