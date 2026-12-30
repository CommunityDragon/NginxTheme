// The pieces that are there to be drawn. Their memory is cut into pages: a piece takes as many as it needs,
// wherever they are free. The vertices lie in the pages of a long list on the graphics card, and the corners of the
// triangles in the same pages of one that is kept here. When no page is left, the pieces that matter least from
// where the camera is make room, whichever way it looks: somebody who turns round finds everything still there.

import { PAGE_CORNERS, pagesFor } from "./choice.ts";
import { type Piece, VERTEX_BYTES } from "./protocol.ts";

export interface Kept extends Pick<Piece, "piece" | "runs" | "spans" | "boxes" | "coat"> {
  /** in the order of what lies in them */
  pages: number[];
  neededIn: number;
}

export type Shelf = ReturnType<typeof createShelf>;

/** after so many rounds without being needed a piece counts for half: what mattered at the last place goes, and what
 *  one saw a moment ago stays */
export const HALF_LIFE = 120;

interface Room {
  pages: number;
  /** the pieces before this one stay for good */
  first: number;
  /** how much a piece matters that is not needed right now */
  weightOf(piece: number): number;
  /** how many bytes a vertex has, when that is another number than usual */
  vertexBytes?: number;
}

export function createShelf(pieces: number, { pages, first, weightOf, ...room }: Room) {
  const { vertexBytes = VERTEX_BYTES } = room;
  const kept: (Kept | undefined)[] = Array.from({ length: pieces });
  const there = new Set<Kept>();
  const free = Array.from({ length: pages }, (_, i) => pages - 1 - i);
  const corners = new Uint16Array(pages * PAGE_CORNERS);
  /** the pieces that may go now, the one that matters least at the end; undefined until somebody needs room */
  let leaving: Kept[] | undefined;
  let round = 1;

  function drop(old: Kept) {
    there.delete(old);
    kept[old.piece] = undefined;
    for (const page of old.pages) {
      free.push(page);
    }
  }

  /** what nobody needs in this round, in the order in which it stays */
  function whatMayGo() {
    return [...there]
      .filter(({ piece, neededIn }) => neededIn < round && piece >= first)
      .map((one) => ({
        one,
        weight: weightOf(one.piece) / (1 + (round - one.neededIn) / HALF_LIFE),
      }))
      .sort((a, b) => b.weight - a.weight)
      .map(({ one }) => one);
  }

  function makeRoom(wanted: number) {
    while (free.length < wanted) {
      leaving ??= whatMayGo();
      const old = leaving.pop();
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
      leaving = undefined;
    },
    need(piece: number) {
      const one = kept[piece];
      if (one) {
        one.neededIn = round;
      }
    },
    /** makes room for a piece that has arrived; undefined when there is none, or when it is there already */
    add({ piece, vertices, indices, runs, spans, boxes, coat }: Piece): Kept | undefined {
      const wanted = pagesFor(vertices.length / vertexBytes, indices.length / 3);
      if (kept[piece] || !makeRoom(wanted)) {
        return undefined;
      }

      const own = free.splice(free.length - wanted, wanted);
      own.forEach((page, i) => {
        const from = i * PAGE_CORNERS;
        corners.set(indices.subarray(from, from + PAGE_CORNERS), page * PAGE_CORNERS);
      });
      const one: Kept = { piece, runs, spans, boxes, coat, pages: own, neededIn: round };
      kept[piece] = one;
      there.add(one);
      return one;
    },
  };
}
