// How much of a map of League a device gets: a phone gets smaller pictures than a computer, and a device for which
// even that was too much (guard.ts) gets the map lighter still.
import { createGuard, type tabStore } from "../../../lib/viewer/guard.ts";

export interface Weight {
  /** so many bytes of the card the pictures of a map may take: all get smaller by halves until they fit */
  pictureRoom: number;
  /** edges are drawn smooth, for which the card keeps the picture four times */
  isSmooth: boolean;
  /** the quality to begin with (viewer.ts) */
  quality: number;
  /** what stands on a map of League and its effects show from the start */
  hasExtras: boolean;
}

const MEGABYTE = 1 << 20;

/** for a computer, for a phone, and for one where that is too much */
export const WEIGHTS: Weight[] = [
  { pictureRoom: 1024 * MEGABYTE, isSmooth: true, quality: 0, hasExtras: true },
  { pictureRoom: 72 * MEGABYTE, isSmooth: true, quality: 2, hasExtras: true },
  { pictureRoom: 24 * MEGABYTE, isSmooth: false, quality: 4, hasExtras: false },
];

/** what a tab remembers begins with this */
const NAME = "map";

/** remembers over a crash how much of a map was on the stage */
export function createKeeper(store: ReturnType<typeof tabStore>, isPhone: boolean) {
  const guard = createGuard(store, { name: NAME, levels: WEIGHTS.length, first: isPhone ? 1 : 0 });
  return { ...guard, weight: () => WEIGHTS[guard.level()] };
}
