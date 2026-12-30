// How the memory for pictures is shared out. A stack holds pictures of one size and kind, and has a fixed number
// of places: large ones for what is near, many small ones for the rest.
import { type PictureTable, SMALLEST_SIDE, TAIL_SIDE } from "../../../../workers/tiles/protocol.ts";

export interface Stack {
  side: number;
  hasAlpha: boolean;
  /** how many pictures it has places for */
  count: number;
}

/** the share of the room that the pictures of a size get at most: what they leave is for the larger ones */
const SHARES: Record<number, number> = { 64: 0.06, 128: 0.12, 256: 0.25, 512: 0.6 };
const LARGEST_SIDE = 1024;
/** bytes of a pixel that is not packed */
const UNPACKED = 4;

/** what a picture takes on the card with all its smaller levels: half a byte for a pixel, or one with alpha, and
 *  four where the card unpacks it */
export function stackBytes(side: number, hasAlpha: boolean, isUnpacked: boolean) {
  let pixels = 0;
  for (let level = side; level >= SMALLEST_SIDE; level /= 2) {
    pixels += level * level;
  }
  const size = hasAlpha ? 1 : 0.5;
  return pixels * (isUnpacked ? UNPACKED : size);
}

interface Room {
  bytes: number;
  isUnpacked: boolean;
  /** so many pictures fit into one stack at most */
  layers: number;
}

/** the stacks for these pictures, the largest first */
export function stacksFor(pictures: PictureTable, { bytes, ...room }: Room): Stack[] {
  const kinds = [false, true].map((hasAlpha) => {
    const sides = Array.from(pictures.sides).filter(
      (_, picture) => (pictures.hasAlpha[picture] === 1) === hasAlpha,
    );
    return {
      hasAlpha,
      sides,
      whole: sides.reduce((sum, side) => sum + stackBytes(side, hasAlpha, room.isUnpacked), 0),
    };
  });
  const whole = kinds.reduce((sum, kind) => sum + kind.whole, 0);
  return kinds
    .flatMap(({ hasAlpha, sides, whole: ofKind }) =>
      shareOut({ hasAlpha, sides, bytes: whole > 0 ? (bytes * ofKind) / whole : 0, ...room }),
    )
    .sort((one, other) => other.side - one.side);
}

/** gives each size its places, the smallest first */
function shareOut({
  hasAlpha,
  sides,
  bytes,
  isUnpacked,
  layers,
}: { hasAlpha: boolean; sides: number[] } & Room): Stack[] {
  const stacks: Stack[] = [];
  let left = bytes;
  for (let side = TAIL_SIDE * 2; side <= LARGEST_SIDE; side *= 2) {
    const size = stackBytes(side, hasAlpha, isUnpacked);
    const wearers = sides.filter((most) => most >= side).length;
    const isLast = !sides.some((most) => most > side);
    const share = isLast ? left : Math.min(left, bytes * (SHARES[side] ?? 1));
    const count = Math.min(wearers, layers, Math.floor(share / size));
    if (count > 0) {
      stacks.push({ side, hasAlpha, count });
      left -= count * size;
    }
  }
  return stacks;
}
