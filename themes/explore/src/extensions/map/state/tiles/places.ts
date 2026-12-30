// Which picture lies where on the card. The small levels of all pictures lie there for good (the tails); a
// larger one gets a place in a stack when something shows it that large, and one that nothing shows now makes room
// for it: the one that was shown smallest, or a long time ago. No place is ever made or thrown away.
import {
  type PictureTable,
  pictureWish,
  TAIL_SIDE,
  type Tail,
} from "../../../../workers/tiles/protocol.ts";
import { createHeap, type Heap } from "./heap.ts";
import { HALF_LIFE } from "./shelf.ts";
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
    /** how large it showed then */
    shown: new Float32Array(places),
    /** what the pictures count that may go now, from the least on, and how many of them are promised already */
    leaving: new Float32Array(places),
    free: places,
    promised: 0,
  }));
  type Holder = (typeof holders)[number];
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

  /** The stack of the largest size up to `side` that has a place for a picture, -1 for none that is larger than
   *  what the picture has now. `least` is what the picture counts in whose place it comes, at most */
  function stackFor(picture: number, side: number, least: number) {
    const hasAlpha = pictures.hasAlpha[picture] === 1;
    return stacks.findIndex((stack, i) => {
      const { leaving, free, promised } = holders[i];
      const isLarger = stack.side <= side && stack.side > sideOf(picture);
      return (
        stack.hasAlpha === hasAlpha && isLarger && promised < free && leaving[promised] < least
      );
    });
  }

  /** what the picture at a place counts: less and less while it does not show */
  const weightAt = ({ neededIn, shown }: Holder, place: number) =>
    shown[place] / (1 + (round - neededIn[place]) / HALF_LIFE);

  /** finds out which pictures may go */
  function countLeaving(holder: Holder) {
    holder.free = 0;
    holder.promised = 0;
    for (let place = 0; place < holder.owners.length; place += 1) {
      if (holder.neededIn[place] !== round) {
        holder.leaving[holder.free] = weightAt(holder, place);
        holder.free += 1;
      }
    }
    holder.leaving.subarray(0, holder.free).sort();
  }

  /** the place whose picture counts least now, -1 when all of them show */
  function whoMayGo(holder: Holder) {
    let found = -1;
    let least = Number.POSITIVE_INFINITY;
    for (let place = 0; place < holder.owners.length; place += 1) {
      const weight = weightAt(holder, place);
      if (holder.neededIn[place] !== round && weight < least) {
        found = place;
        least = weight;
      }
    }
    return found;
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
    /** Adds the pictures that should be larger to the list of what is missing. They weigh as many pixels as one
     *  of theirs covers now. While something moves only what counts less makes room for them: with too few places
     *  for all that one sees when turning round, pictures would come and go with every turn */
    wishInto(wishes: Heap, isMoving: boolean) {
      queue.clear();
      for (let i = 0; i < askedCount; i += 1) {
        const picture = asked[i];
        const side = sideOf(picture);
        const holder = holders[textures[picture]];
        if (holder && side < reaches[picture] * TOO_LARGE) {
          holder.neededIn[layers[picture]] = round;
          holder.shown[layers[picture]] = reaches[picture];
        }
        if (wantedSide(picture) > side) {
          queue.push(picture, reaches[picture] / side);
        }
      }
      holders.forEach(countLeaving);

      while (queue.count() > 0) {
        const weight = queue.heaviest();
        const picture = queue.pop();
        const least = isMoving ? reaches[picture] : Number.POSITIVE_INFINITY;
        const stack = stackFor(picture, wantedSide(picture), least);
        if (stack >= 0) {
          holders[stack].promised += 1;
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
      const { owners, neededIn, shown } = holders[stack];
      const layer = whoMayGo(holders[stack]);
      if (layer < 0) {
        return undefined;
      }

      const last = owners[layer] - 1;
      if (last >= 0) {
        moveToTail(last);
      }
      const old = holders[textures[picture]];
      if (old) {
        old.owners[layers[picture]] = 0;
        old.shown[layers[picture]] = 0;
      }
      owners[layer] = picture + 1;
      neededIn[layer] = round;
      shown[layer] = reaches[picture];
      textures[picture] = stack;
      layers[picture] = layer;
      return { texture: stack, layer };
    },
    textures,
    layers,
  };
}
