// A group of figures: one skin that does one thing, wherever on the map it stands. Loaded in figures.ts,
// drawn in crowd.ts and written into a file in glb-figures.ts.
import type { Clip } from "../../../lib/character/clips.ts";
import type { Figure, Texture } from "../../../lib/character/figure.ts";
import { type Moment, momentOf } from "../../../lib/character/moment.ts";
import { durationOf, type Motion, skinMatrices, worldsAt } from "../../../lib/character/motion.ts";
import { IDENTITY, type Matrix, MIRROR, multiply } from "../../../lib/scene/matrix.ts";
import type { Placement } from "./placements.ts";

/** a texture, and where its original is under game/ */
export interface Worn extends Texture {
  path: string;
}

export interface Group {
  figure: Figure<Worn>;
  clip: Clip | undefined;
  motion: Motion | undefined;
  /** no part of it is farther than this from the spot it stands on */
  reach: number;
  places: Placement[];
}

/** what a group does when the map's clock is at `seconds`: what it shows, and how its joints are */
export function stanceOf({ figure, clip, motion }: Group, seconds: number) {
  const duration = motion ? durationOf(motion) : 0;
  const time = duration > 0 ? seconds % duration : 0;
  const { skeleton } = figure;
  const moment: Moment = momentOf(figure, { clip, time, duration, clock: seconds });
  const joints: Matrix = skeleton
    ? skinMatrices(skeleton, worldsAt(skeleton, motion, time))
    : IDENTITY;
  return { moment, joints };
}

/** from the space of a figure's mesh, which is the viewer's, to its place on the map there */
export function worldOf({ look }: Pick<Figure, "look">, { world }: Placement): Matrix {
  const sized = world.map((value, i) => (i < 12 ? value * look.scale : value));
  return multiply(MIRROR, multiply(sized, MIRROR));
}
