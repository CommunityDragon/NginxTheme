// How likely the shop shows a certain champion: worked out exactly, one shop after the other.
//
// Each slot first takes a cost, by the odds of the level, and then one of the copies of that cost that are
// left, each as likely as the other. What a shop shows is out of the pool until the next one. Copies of the
// champion are bought and stay out.

/** places in a shop. The game's files have the odds of a place, but not how many there are: five is what
 *  everybody sees in a match */
export const SLOTS = 5;

/** three stars take nine copies: nobody looks for more */
export const MOST_COPIES = 9;

/** what a slot of the shop is filled from */
export interface Pool {
  /** how likely a slot has the champion's cost: 0.3 */
  odds: number;
  /** copies of the champion that are left */
  copies: number;
  /** copies of the other champions of its cost that are left */
  others: number;
}

const zeros = (length: number): number[] => Array.from({ length }, () => 0);

const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);

/** how likely one shop shows none, one, two … five copies of the champion */
export function copiesInShop(pool: Pool): number[] {
  // likely[found][shown]: so many of the champion and so many others of its cost in the slots so far
  let likely = [[1]];
  for (let filled = 0; filled < SLOTS; filled += 1) {
    likely = withNextSlot(likely, pool);
  }
  return likely.map(sum);
}

function withNextSlot(likely: number[][], { odds, copies, others }: Pool) {
  const next = Array.from({ length: likely.length + 1 }, () => zeros(likely.length + 1));
  likely.forEach((row, found) => {
    row.forEach((chance, shown) => {
      const left = copies - found + others - shown;
      if (chance === 0) {
        return;
      }
      const isIt = left > 0 ? (odds * (copies - found)) / left : 0;
      const isOther = left > 0 ? (odds * (others - shown)) / left : 0;
      next[found + 1][shown] += chance * isIt;
      next[found][shown + 1] += chance * isOther;
      next[found][shown] += chance * (1 - isIt - isOther);
    });
  });
  return next;
}

/** how likely so many shops have at least one, two … nine copies of the champion */
export function chancesToFind(pool: Pool, shops: number): number[] {
  // likely[found]: so many copies are bought; the last one is for nine and more
  let likely = [1, ...zeros(MOST_COPIES)];
  // a shop goes by how many copies are gone already, whichever shop it is
  const shopAfter = likely.map((_, found) =>
    copiesInShop({ ...pool, copies: Math.max(pool.copies - found, 0) }),
  );

  for (let shop = 0; shop < shops; shop += 1) {
    const next = zeros(likely.length);
    likely.forEach((chance, found) => {
      shopAfter[found].forEach((share, more) => {
        next[Math.min(found + more, MOST_COPIES)] += chance * share;
      });
    });
    likely = next;
  }
  return likely.slice(1).map((_, index) => sum(likely.slice(index + 1)));
}

/** how likely one shop has the champion */
export const chanceInShop = (pool: Pool) => 1 - copiesInShop(pool)[0];
