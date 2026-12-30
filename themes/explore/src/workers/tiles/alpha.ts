// The smaller levels of a picture with holes are stored fainter than they are, so that as much of them passes the test
// for holes as of the largest one. The maps of League blend such pictures over what is behind them, and there trees
// would be see-through from afar. This makes the most solid spot of a level solid again, and the rest with it.
import type { BlockKind } from "../../lib/tiles/protocol.ts";

/** a block of 4 by 4 pixels, whose first two bytes say how strong its alpha is */
const BLOCK_BYTES = 16;
const SOLID = 255;

/** How a kind of block has its alpha. That of computers says the strongest and the weakest, and that of phones the
 *  middle and how wide the steps from there are: up to nine of them (the tiles use one table of steps only) */
const PHONE = { steps: 9, most: 15, table: 11 };

/** makes the alpha of a level so many times stronger that its most solid spot is solid, but `most` times at most. Says
 *  how many times that was */
export function strengthenAlpha(
  bytes: Uint8Array,
  kind: BlockKind,
  most = Number.POSITIVE_INFINITY,
) {
  const isPhone = kind === "etc";
  let strongest = 0;
  // hot: a picture of 1,024 px has 65,536 blocks
  for (let at = 0; at < bytes.length; at += BLOCK_BYTES) {
    const steps = isPhone ? (bytes[at + 1] >> 4) * PHONE.steps : 0;
    strongest = Math.max(strongest, bytes[at] + steps);
  }
  const times = strongest > 0 ? Math.min(most, Math.max(1, SOLID / strongest)) : 1;
  if (times === 1) {
    return times;
  }

  for (let at = 0; at < bytes.length; at += BLOCK_BYTES) {
    bytes[at] = Math.min(SOLID, Math.round(bytes[at] * times));
    if (isPhone) {
      const step = Math.min(PHONE.most, Math.round((bytes[at + 1] >> 4) * times));
      bytes[at + 1] = (step << 4) | PHONE.table;
    } else {
      bytes[at + 1] = Math.min(SOLID, Math.round(bytes[at + 1] * times));
    }
  }
  return times;
}
