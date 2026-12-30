// The pieces that are on the graphics card. The vertices lie in one long list, which is cut into pages: a piece
// takes as many as it needs, wherever they are free. When none are left, the pieces that were not needed for
// the longest time make room.
import type { Piece } from "../../../../workers/tiles/protocol.ts";
import { release } from "../../../../workers/tiles/unpack.ts";
import { pagesFor } from "./choice.ts";

/** a piece that is there: its vertices are on the card, the rest is here */
export interface Kept extends Pick<Piece, "piece" | "indices" | "runs" | "spans"> {
  /** the pages of its vertices, in their order */
  pages: number[];
  neededIn: number;
}

export type Shelf = ReturnType<typeof createShelf>;

/** the pieces before `first` stay for good */
export function createShelf(pieces: number, { pages, first }: { pages: number; first: number }) {
  const kept: (Kept | undefined)[] = Array.from({ length: pieces });
  const there = new Set<Kept>();
  const free = Array.from({ length: pages }, (_, i) => pages - 1 - i);
  let round = 1;

  function drop(old: Kept) {
    there.delete(old);
    kept[old.piece] = undefined;
    free.push(...old.pages.reverse());
    release(old.indices.buffer);
  }

  /** the piece that nobody needed for the longest time; undefined when all are needed */
  function oldest() {
    let found: Kept | undefined;
    for (const candidate of there) {
      const isOlder = candidate.neededIn < (found?.neededIn ?? round);
      found = isOlder && candidate.piece >= first ? candidate : found;
    }
    return found;
  }

  return {
    isThere: (piece: number) => kept[piece] !== undefined,
    get: (piece: number) => kept[piece],
    /** a new choice begins */
    begin() {
      round += 1;
    },
    need(piece: number) {
      const one = kept[piece];
      if (one) {
        one.neededIn = round;
      }
    },
    /** makes room for a piece that has arrived; undefined when there is none */
    add({ piece, vertices, indices, runs, spans }: Piece): Kept | undefined {
      const wanted = pagesFor(vertices.length / 16);
      while (free.length < wanted) {
        const old = oldest();
        if (!old || kept[piece]) {
          return undefined;
        }
        drop(old);
      }
      const pagesOf = Array.from({ length: wanted }, () => free.pop() ?? 0);
      const one: Kept = { piece, indices, runs, spans, pages: pagesOf, neededIn: round };
      kept[piece] = one;
      there.add(one);
      return one;
    },
  };
}
