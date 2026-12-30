// Sorts what is drawn so that the card has little to change: all triangles with the same look whose pictures lie
// in the same texture become one list, and are drawn in one call. In a list the nearest come first, so that what
// is behind them costs nothing.

import { type Listed, PAGE_CORNERS, PAGE_VERTICES } from "./choice.ts";
import { LOOKS, RUN_NUMBERS } from "./protocol.ts";
import type { Kept, Shelf } from "./shelf.ts";

/** what one sees through is drawn from the farthest to the nearest */
const CLEAR = LOOKS.indexOf("clear");

/** some triangles of a piece, by the pages it lies in and its first corner */
interface Corners {
  pages: number[];
  from: number;
  count: number;
}

/** copies corners from the pages of the shelf into a list of triangles */
export function copyCorners(
  corners: Uint16Array,
  { pages, from, count }: Corners,
  { indices, to }: { indices: Uint32Array; to: number },
) {
  // hot: all corners of all triangles
  for (let i = 0; i < count; i += 1) {
    const place = from + i;
    const page = pages[Math.floor(place / PAGE_CORNERS)];
    const vertex = corners[page * PAGE_CORNERS + (place % PAGE_CORNERS)];
    indices[to + i] = pages[vertex >> 8] * PAGE_VERTICES + (vertex & 255);
  }
}

export type Plan = ReturnType<typeof createPlan>;

/** room for so many triangles from a shelf, and for lists of so many textures */
export function createPlan(shelf: Shelf, triangles: number, textures: number) {
  const indices = new Uint32Array(triangles * 3);
  const starts = new Uint32Array(LOOKS.length * textures);
  const counts = new Uint32Array(LOOKS.length * textures);
  let total = 0;

  const listOf = (look: number, texture: number) => look * textures + texture;

  /** gives each list its place, one after the other */
  function placeLists() {
    total = 0;
    for (let list = 0; list < counts.length; list += 1) {
      starts[list] = total;
      total += counts[list];
      counts[list] = 0;
    }
  }

  /** counts what each list gets, and says how many of the pieces that is. Stand-ins may be larger than what they
   *  stand in for; should they ever be too many, the farthest are left out */
  function countLists(drawn: Listed, textureOf: Uint8Array) {
    let left = triangles * 3;
    for (let i = 0; i < drawn.count; i += 1) {
      const runs = shelf.get(drawn.items[i])?.runs ?? [];
      for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
        left -= runs[run + 3];
      }
      if (left < 0) {
        return i;
      }
      for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
        counts[listOf(runs[run + 1], textureOf[runs[run]])] += runs[run + 3];
      }
    }
    return drawn.count;
  }

  /** copies the triangles of a piece to the ends of their lists */
  function copy({ runs, pages }: Kept, textureOf: Uint8Array, isClear: boolean) {
    const { corners } = shelf;
    for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
      const look = runs[run + 1];
      if ((look === CLEAR) !== isClear) {
        continue;
      }
      const list = listOf(look, textureOf[runs[run]]);
      const from = runs[run + 2];
      const to = starts[list] + counts[list];
      const count = runs[run + 3];
      copyCorners(corners, { pages, from, count }, { indices, to });
      counts[list] += count;
    }
  }

  return {
    /** `drawn` are pieces from the nearest to the farthest */
    make(drawn: Listed, textureOf: Uint8Array) {
      const { get } = shelf;
      counts.fill(0);
      const count = countLists(drawn, textureOf);
      placeLists();

      for (let i = 0; i < count; i += 1) {
        const nearest = get(drawn.items[i]);
        const farthest = get(drawn.items[count - 1 - i]);
        if (nearest) {
          copy(nearest, textureOf, false);
        }
        if (farthest) {
          copy(farthest, textureOf, true);
        }
      }
    },
    /** the corners of all triangles, by their place in the list of vertices */
    indices,
    total: () => total,
    startOf: (look: number, texture: number) => starts[listOf(look, texture)],
    countOf: (look: number, texture: number) => counts[listOf(look, texture)],
    clear() {
      counts.fill(0);
      total = 0;
    },
  };
}
