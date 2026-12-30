// Which picture lies where on the card. The small levels of all pictures lie there for good (the tails); a
// larger one gets a place in a stack when something shows it that large, and whoever was not needed for the
// longest time makes room for it. No place is ever made or thrown away.
import {
  type PictureTable,
  pictureWish,
  TAIL_SIDE,
  type Tail,
} from "../../../../workers/tiles/protocol.ts";
import { createHeap, type Heap } from "./heap.ts";
import type { Stack } from "./stacks.ts";

/** a picture may be shown this much larger than it is before the next size is fetched */
const STRETCH = 1.25;
/** a place whose picture is this many times larger than it shows is given to who needs it */
const TOO_LARGE = 4;

export type Places = ReturnType<typeof createPlaces>;

/** the textures are numbered: first the stacks, then the tails */
export function createPlaces(pictures: PictureTable, stacks: Stack[], tails: Tail[]) {
  // one more for what has only light on it
  const count = pictures.sides.length + 1;
  /** the texture that each picture is drawn from, and its layer there */
  const textures = new Uint8Array(count);
  const layers = new Uint16Array(count);
  const tailTextures = new Uint8Array(count);
  const tailLayers = new Uint16Array(count);
  /** for each place of a stack its picture, counted from 1, and in which round it was needed */
  const holders = stacks.map(({ count: places }) => ({
    owners: new Uint16Array(places),
    neededIn: new Uint32Array(places),
    /** how many places nobody needs now */
    free: places,
  }));
  /** how many pixels of the screen the whole picture covers, where it shows largest */
  const reaches = new Float32Array(count);
  const asked = new Uint16Array(count);
  let askedCount = 0;
  const queue = createHeap(count);
  let round = 1;

  tails.forEach(({ pictures: inTail }, tail) => {
    inTail.forEach((picture, layer) => {
      tailTextures[picture] = stacks.length + tail;
      tailLayers[picture] = layer;
      moveToTail(picture);
    });
  });

  function moveToTail(picture: number) {
    textures[picture] = tailTextures[picture];
    layers[picture] = tailLayers[picture];
  }

  const sideOf = (picture: number) => stacks[textures[picture]]?.side ?? TAIL_SIDE;

  /** a picture shows this large in the round that has begun */
  function ask(picture: number, reach: number) {
    if (reaches[picture] === 0 && reach > 0) {
      asked[askedCount] = picture;
      askedCount += 1;
    }
    reaches[picture] = Math.max(reaches[picture], reach);
  }

  /** the stack of the largest size up to `side` that has a place for a picture, -1 for none that is larger than
   *  what the picture has now */
  function stackFor(picture: number, side: number) {
    const hasAlpha = pictures.hasAlpha[picture] === 1;
    return stacks.findIndex(
      (stack, i) =>
        stack.hasAlpha === hasAlpha &&
        stack.side <= side &&
        stack.side > sideOf(picture) &&
        holders[i].free > 0,
    );
  }

  /** the size that shows all there is to see */
  function wantedSide(picture: number) {
    let side = TAIL_SIDE;
    while (side < pictures.sides[picture] && side * STRETCH < reaches[picture]) {
      side *= 2;
    }
    return side;
  }

  return {
    begin() {
      round += 1;
      for (let i = 0; i < askedCount; i += 1) {
        reaches[asked[i]] = 0;
      }
      askedCount = 0;
    },
    ask,
    /** adds the pictures that should be larger to the list of what is missing. They weigh as many pixels as one
     *  of theirs covers now */
    wishInto(wishes: Heap) {
      for (const holder of holders) {
        holder.free = holder.owners.length;
      }
      queue.clear();
      for (let i = 0; i < askedCount; i += 1) {
        const picture = asked[i];
        const side = sideOf(picture);
        const holder = holders[textures[picture]];
        if (holder && side < reaches[picture] * TOO_LARGE) {
          holder.neededIn[layers[picture]] = round;
          holder.free -= 1;
        }
        if (wantedSide(picture) > side) {
          queue.push(picture, reaches[picture] / side);
        }
      }

      while (queue.count() > 0) {
        const weight = queue.heaviest();
        const picture = queue.pop();
        const stack = stackFor(picture, wantedSide(picture));
        if (stack >= 0) {
          holders[stack].free -= 1;
          wishes.push(pictureWish(picture, Math.log2(stacks[stack].side / TAIL_SIDE) - 1), weight);
        }
      }
    },
    /** gives a picture that has arrived its place; undefined when nobody can make room for it any more */
    settle(picture: number, side: number) {
      const hasAlpha = pictures.hasAlpha[picture] === 1;
      const stack = stacks.findIndex((one) => one.side === side && one.hasAlpha === hasAlpha);
      if (stack < 0 || side <= sideOf(picture)) {
        return undefined;
      }
      const { owners, neededIn } = holders[stack];
      let layer = 0;
      for (let place = 1; place < owners.length; place += 1) {
        layer = neededIn[place] < neededIn[layer] ? place : layer;
      }
      if (neededIn[layer] === round) {
        return undefined;
      }

      const last = owners[layer] - 1;
      if (last >= 0) {
        moveToTail(last);
      }
      const old = holders[textures[picture]];
      if (old) {
        old.owners[layers[picture]] = 0;
        old.neededIn[layers[picture]] = 0;
      }
      owners[layer] = picture + 1;
      neededIn[layer] = round;
      textures[picture] = stack;
      layers[picture] = layer;
      return { texture: stack, layer };
    },
    textures,
    layers,
  };
}
