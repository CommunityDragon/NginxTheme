// What the page and the worker that makes shorter lists of triangles say to each other: one question, and its answer.
import type { ShortList } from "../../lib/character/shorter.ts";
import type { Mesh } from "../../lib/character/skn.ts";

export interface ListsRequest {
  mesh: Mesh;
  /** how many triangles each list may have, the longest first */
  most: number[];
}

export type ListsReply = ShortList[];
