// The pieces that are there to be drawn. Their memory is cut into pages: a piece takes as many as it needs,
// wherever they are free. The vertices lie in the pages of a long list on the graphics card, and the corners of the
// triangles in the same pages of one that is kept here. When no page is left, the pieces that were not needed for
// the longest time make room.
import type { Piece } from "../../../../workers/tiles/protocol.ts";
import { PAGE_CORNERS, pagesFor } from "./choice.ts";

export interface Kept extends Pick<Piece, "piece" | "runs" | "spans"> {
  /** in the order of what lies in them */
  pages: number[];
  neededIn: number;
}

export type Shelf = ReturnType<typeof createShelf>;

/** the pieces before `first` stay for good */
export function createShelf(pieces: number, { pages, first }: { pages: number; first: number }) {
  const kept: (Kept | undefined)[] = Array.from({ length: pieces });
  const there = new Set<Kept>();
  const free = Array.from({ length: pages }, (_, i) => pages - 1 - i);
  const corners = new Uint16Array(pages * PAGE_CORNERS);
  let round = 1;

  function drop(old: Kept) {
    there.delete(old);
    kept[old.piece] = undefined;
    for (const page of old.pages) {
      free.push(page);
    }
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

  function makeRoom(wanted: number) {
    while (free.length < wanted) {
      const old = oldest();
      if (!old) {
        return false;
      }
      drop(old);
    }
    return true;
  }

  return {
    isThere: (piece: number) => kept[piece] !== undefined,
    get: (piece: number) => kept[piece],
    /** the vertex of each corner of the triangles, page after page: its place among those of its piece */
    corners,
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
    /** makes room for a piece that has arrived; undefined when there is none, or when it is there already */
    add({ piece, vertices, indices, runs, spans }: Piece): Kept | undefined {
      const wanted = pagesFor(vertices.length / 16, indices.length / 3);
      if (kept[piece] || !makeRoom(wanted)) {
        return undefined;
      }

      const own = free.splice(free.length - wanted, wanted);
      own.forEach((page, i) => {
        const from = i * PAGE_CORNERS;
        corners.set(indices.subarray(from, from + PAGE_CORNERS), page * PAGE_CORNERS);
      });
      const one: Kept = { piece, runs, spans, pages: own, neededIn: round };
      kept[piece] = one;
      there.add(one);
      return one;
    },
  };
}
