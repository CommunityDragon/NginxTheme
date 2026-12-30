// The pictures of a map lie in a few stacks, each of one size: the card draws things with different pictures of
// one stack in one go. A map has 80 to 400 pictures.
import type { PictureLimits, Slot, Stack } from "./protocol.ts";

/** smaller ones are drawn larger: a stack for a few of them would cost more */
const SMALLEST = 256;
/** every card can have so many in one stack, and the vertices have a byte for the place in it */
export const MOST_LAYERS = 256;
/** pictures may get smaller by half so many times to fit */
const MOST_HALVINGS = 3;

export interface Stacks {
  stacks: Stack[];
  /** where each picture lies, by its number in the file */
  slots: Map<number, Slot>;
}

/** puts the pictures into stacks, all of them so many times smaller by half that there is room for them */
export function stacksOf(sizes: Map<number, [number, number]>, limits: PictureLimits): Stacks {
  for (let halvings = 0; ; halvings += 1) {
    const stacked = stackAll(sizes, limits.longest, halvings);
    if (halvings === MOST_HALVINGS || bytesOf(stacked.stacks) <= limits.room) {
      return stacked;
    }
  }
}

/** what they take on the card, with their smaller versions */
export const bytesOf = (stacks: Stack[]) =>
  stacks.reduce((sum, { side, count }) => sum + (side * side * 4 * count * 4) / 3, 0);

function stackAll(sizes: Map<number, [number, number]>, longest: number, halvings: number): Stacks {
  const stacks: Stack[] = [];
  const slots = new Map<number, Slot>();
  /** the stack of each size that has room */
  const open = new Map<number, number>();

  for (const [picture, size] of sizes) {
    const side = sideFor(Math.max(...size), longest) >> halvings;
    let stack = open.get(side) ?? -1;
    if (stack < 0 || stacks[stack].count === MOST_LAYERS) {
      stack = stacks.push({ side, count: 0 }) - 1;
      open.set(side, stack);
    }
    slots.set(picture, { stack, layer: stacks[stack].count });
    stacks[stack].count += 1;
  }
  return { stacks, slots };
}

/** the next power of two */
function sideFor(longest: number, most: number) {
  let side = SMALLEST;
  while (side < longest && side < most) {
    side *= 2;
  }
  return side;
}
