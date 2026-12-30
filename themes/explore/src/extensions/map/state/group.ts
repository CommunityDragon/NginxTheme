// A group of figures: one skin that does one thing, wherever on the map it stands. Loaded in figures.ts,
// drawn in crowd.ts and written into a file in glb-figures.ts.
import type { Figure, Texture } from "../../../lib/character/figure.ts";
import type { Acting } from "../../../lib/character/posed.ts";
import { type Matrix, MIRROR, multiply } from "../../../lib/scene/matrix.ts";
import type { Placement } from "./placements.ts";

/** a texture, and where its original is under game/ */
interface Worn extends Texture {
  path: string;
}

export interface Group extends Acting {
  figure: Figure<Worn>;
  /** the same figure with fewer triangles, for when it is far away */
  far?: Figure;
  /** no part of it is farther than this from the spot it stands on */
  reach: number;
  places: Placement[];
}

/** from the space of a figure's mesh, which is the viewer's, to its place on the map there */
export function worldOf({ look }: Pick<Figure, "look">, { world }: Placement): Matrix {
  const sized = world.map((value, i) => (i < 12 ? value * look.scale : value));
  return multiply(MIRROR, multiply(sized, MIRROR));
}

/** how many times larger a place makes what stands there, whichever way it does so most */
export const widestOf = (world: Matrix) =>
  Math.max(...[0, 4, 8].map((at) => Math.hypot(...world.subarray(at, at + 3))));
