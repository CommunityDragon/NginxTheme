// How much memory a map takes on which machine, and between what the governor chooses there. The memory is asked
// for once and stays the same; how much of it a picture uses changes all the time.
import type { Limits } from "../viewer/governor.ts";
import type { Shares } from "./stacks.ts";

/** What a map may show besides itself: the figures that stand on it, and the effects that play over it. The map comes
 *  first */
export interface Allowance {
  /** triangles of the figures in a picture */
  triangles: number;
  /** groups of figures that move, the nearest ones; all others stand still */
  moving: number;
  /** triangles of a figure from close by, where all of them stand still */
  still: number;
  /** what reaches less far than this share of its distance is left out */
  smallest: number;
  /** the longer side of a figure's pictures where all of them stand still, in pixels */
  side: number;
  /** what the pictures of the figures may take of the machine's (`Machine.pictureBytes`) */
  pictureBytes: number;
  /** effects that play at once */
  effects: number;
  /** the longer side of their pictures, in pixels */
  effectSide: number;
  /** they play from the start, and not only once somebody wants them */
  playsEffects: boolean;
}

export interface Machine {
  /** pages of 256 vertices for the pieces, 4 KB each */
  pages: number;
  /** bytes for the pictures that are larger than 32 pixels, as the card keeps them */
  pictureBytes: number;
  /** how the sizes share them */
  shares: Shares;
  limits: Limits;
  /** the effort of the first pictures, 0 to 1 */
  start: number;
  /** triangles of the picture that stays when nothing moves any more */
  atRest: number;
  allowance: Allowance;
}

const MEGABYTE = 1 << 20;

const NOTHING: Allowance = {
  triangles: 0,
  moving: 0,
  still: 0,
  smallest: 1,
  side: 0,
  pictureBytes: 0,
  effects: 0,
  effectSide: 0,
  playsEffects: false,
};

/** a small picture of the map needs many small pictures; a large one also some that fill it */
const SMALL_SCREEN: Shares = { 64: 0.1, 128: 0.25, 256: 0.65 };
const LARGE_SCREEN: Shares = { 64: 0.06, 128: 0.12, 256: 0.25, 512: 0.35, 1024: 0.22 };
/** there are more pixels than this on some phones, and nobody sees them */
const MOST_DENSITY = 2;

/** where a map was too much for a machine: what every machine can draw that can show the page */
export const FLOOR: Machine = {
  pages: 1024,
  pictureBytes: 4 * MEGABYTE,
  shares: SMALL_SCREEN,
  limits: {
    least: { triangles: 20_000, density: 0.5 },
    most: { triangles: 40_000, density: 1 },
  },
  start: 0,
  atRest: 40_000,
  allowance: NOTHING,
};

/** one that draws without a graphics card */
const PROCESSOR: Machine = {
  pages: 2560,
  pictureBytes: 10 * MEGABYTE,
  shares: SMALL_SCREEN,
  limits: {
    least: { triangles: 20_000, density: 0.5 },
    most: { triangles: 120_000, density: 1 },
  },
  start: 0.25,
  // a picture at rest takes as long as its pixels do, and hardly longer for more triangles
  atRest: 200_000,
  allowance: {
    triangles: 10_000,
    moving: 0,
    still: 1500,
    smallest: 0.02,
    side: 128,
    pictureBytes: 2 * MEGABYTE,
    effects: 8,
    effectSide: 64,
    playsEffects: false,
  },
};

/** for a map in small beside a list of files, whatever the machine is: the map and nothing on it, so that it is a few MB
 *  and stands still */
export const SMALL: Machine = { ...PROCESSOR, allowance: NOTHING };

const PHONE: Machine = {
  pages: 4608,
  pictureBytes: 24 * MEGABYTE,
  shares: LARGE_SCREEN,
  limits: {
    least: { triangles: 20_000, density: 0.75 },
    most: { triangles: 240_000, density: MOST_DENSITY },
  },
  start: 0.4,
  atRest: 400_000,
  allowance: {
    triangles: 40_000,
    moving: 0,
    still: 4000,
    smallest: 0.012,
    side: 256,
    pictureBytes: 6 * MEGABYTE,
    effects: 24,
    effectSide: 128,
    playsEffects: false,
  },
};

const COMPUTER: Machine = {
  pages: 16_384,
  pictureBytes: 192 * MEGABYTE,
  shares: LARGE_SCREEN,
  limits: {
    least: { triangles: 40_000, density: 0.75 },
    most: { triangles: 1_000_000, density: MOST_DENSITY },
  },
  start: 0.6,
  atRest: 1_000_000,
  allowance: {
    triangles: 400_000,
    moving: 48,
    still: Number.POSITIVE_INFINITY,
    smallest: 0.004,
    side: 512,
    pictureBytes: 64 * MEGABYTE,
    effects: 240,
    effectSide: Number.POSITIVE_INFINITY,
    playsEffects: true,
  },
};

/** what the guard over a crash notes in the tab (viewer/guard.ts), and that it knows two weights: what the machine can
 *  do, and as little as there is */
export const TILE_GUARD = { name: "tiles", levels: 2, first: 0 };

export function machineFor({ isSoftware, isPhone }: { isSoftware: boolean; isPhone: boolean }) {
  if (isSoftware) {
    return PROCESSOR;
  }
  return isPhone ? PHONE : COMPUTER;
}
