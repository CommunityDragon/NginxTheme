// The pictures of a map lie in a few stacks, each of one size: the card draws things with different pictures of
// one stack in one go. A map has 80 to 400 pictures.
import type { Slot, Stack } from "./protocol.ts";

/** smaller ones are drawn larger: a stack for a few of them would cost more */
const SMALLEST = 256;
/** every card can have so many in one stack, and the vertices have a byte for the place in it */
export const MOST_LAYERS = 256;

export interface Stacks {
  stacks: Stack[];
  /** where each picture lies, by its number in the file */
  slots: Map<number, Slot>;
}

/** puts the pictures into stacks; `most` is the longest side that one may have */
export function stacksOf(sizes: Map<number, [number, number]>, most: number): Stacks {
  const stacks: Stack[] = [];
  const slots = new Map<number, Slot>();
  /** the stack of each size that has room */
  const open = new Map<number, number>();

  for (const [picture, size] of sizes) {
    const side = sideFor(Math.max(...size), most);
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
