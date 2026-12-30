// Picks what is drawn of a map: what is in front of the camera, and large enough on the picture to be seen.
import { type Box, ballSightOf, sightOf } from "../../../../lib/scene/sight.ts";
import type { View } from "../../../../lib/scene/view.ts";
import {
  type Block,
  type Crowd,
  type Lot,
  type Pack,
  PLACE_FLOATS,
} from "../../../../workers/world/protocol.ts";

/** what is left out besides what is out of sight */
export interface Detail {
  /** what is smaller than this is left out: how far a ball reaches in the picture for each metre that it is
   *  away, as a share of a metre */
  smallest: number;
  /** the houses and hills far behind the map show */
  hasDistant: boolean;
}

/** a call to the card: some triangles, once, or at so many places that start with that one */
export interface Draw {
  lot: Lot;
  firstIndex: number;
  indexCount: number;
  places?: { first: number; count: number };
}

export interface Choice {
  draws: Draw[];
  /** the places of all crowds that are drawn, one after the other, PLACE_FLOATS each */
  places: Float32Array;
}

/** what is solid comes first: most of what lies behind it then costs nothing */
const LOOKS: Lot["look"][] = ["solid", "cut", "clear"];

export function createChooser({ blocks, crowds }: Pack) {
  const most = crowds.reduce((sum, { places }) => sum + places.length, 0);
  const seen = new Float32Array(most);

  /** a block up to the last of its things that are large enough: the first ones are the largest */
  function chooseBlock(block: Block, eye: number[], smallest: number): Draw | undefined {
    const least = smallest * distanceTo(block, eye);
    const count = countLarger(block.sizes, least);
    return count > 0
      ? { lot: block, firstIndex: block.firstIndex, indexCount: block.ends[count - 1] }
      : undefined;
  }

  /** the places of a crowd that are seen; they go to the list from `first` on */
  function chooseCrowd(
    { balls, places, weight, ...crowd }: Crowd,
    { eye, isSeen }: { eye: number[]; isSeen: ReturnType<typeof ballSightOf> },
    smallest: number,
    first: number,
  ): Draw | undefined {
    let count = 0;
    const share = (smallest * weight) ** 2;
    // hot: thousands of places for each picture
    for (let place = 0; place * 4 < balls.length; place += 1) {
      const at = place * 4;
      const [x, y, z] = [balls[at] - eye[0], balls[at + 1] - eye[1], balls[at + 2] - eye[2]];
      const reach = balls[at + 3];
      const least = share * (x * x + y * y + z * z);
      if (reach * reach > least && isSeen(balls, at)) {
        const from = place * PLACE_FLOATS;
        for (let k = 0; k < PLACE_FLOATS; k += 1) {
          seen[(first + count) * PLACE_FLOATS + k] = places[from + k];
        }
        count += 1;
      }
    }
    const { firstIndex, indexCount } = crowd;
    return count > 0 ? { lot: crowd, firstIndex, indexCount, places: { first, count } } : undefined;
  }

  return ({ viewProjection, eye }: View, { smallest, hasDistant }: Detail): Choice => {
    const isBoxSeen = sightOf(viewProjection);
    const isSeen = ballSightOf(viewProjection);
    const isThere = ({ isDistant }: Lot) => hasDistant || !isDistant;
    const draws: Draw[] = [];
    let placed = 0;

    for (const look of LOOKS) {
      const isDrawn = (lot: Lot) => lot.look === look && isThere(lot);
      const drawn = blocks
        .filter((block) => isDrawn(block) && isBoxSeen(block))
        .flatMap((block) => chooseBlock(block, eye, smallest) ?? []);
      for (const crowd of crowds.filter(isDrawn)) {
        const draw = chooseCrowd(crowd, { eye, isSeen }, smallest, placed);
        if (draw) {
          drawn.push(draw);
          placed += draw.places?.count ?? 0;
        }
      }
      // the card changes its pictures as rarely as can be
      draws.push(...drawn.sort((one, other) => one.lot.stack - other.lot.stack));
    }
    return { draws, places: seen.subarray(0, placed * PLACE_FLOATS) };
  };
}

/** from a point to the nearest one of a box */
const distanceTo = ({ low, high }: Box, point: number[]) =>
  Math.hypot(...point.map((value, k) => Math.max(low[k] - value, 0, value - high[k])));

/** how many of the values, which get smaller and smaller, are larger than this one */
function countLarger(values: Float32Array, least: number) {
  let [low, high] = [0, values.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (values[middle] > least) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
