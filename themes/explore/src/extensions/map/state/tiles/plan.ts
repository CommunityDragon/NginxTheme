// Sorts what is drawn so that the card has little to change: all triangles with the same look whose pictures lie
// in the same texture become one list, and are drawn in one call. In a list the nearest come first, so that what
// is behind them costs nothing.
import { LOOKS, RUN_NUMBERS } from "../../../../workers/tiles/protocol.ts";
import { type Listed, PAGE_VERTICES } from "./choice.ts";
import type { Kept } from "./shelf.ts";

/** what one sees through is drawn from the farthest to the nearest */
const CLEAR = LOOKS.indexOf("clear");

export type Plan = ReturnType<typeof createPlan>;

/** room for so many triangles, and for lists of so many textures */
export function createPlan(triangles: number, textures: number) {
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

  /** copies the triangles of a piece to the ends of their lists */
  function copy({ indices: own, runs, pages }: Kept, textureOf: Uint8Array, isClear: boolean) {
    for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
      const look = runs[run + 1];
      if ((look === CLEAR) !== isClear) {
        continue;
      }
      const list = listOf(look, textureOf[runs[run]]);
      const from = runs[run + 2];
      const to = starts[list] + counts[list];
      const count = runs[run + 3];
      // hot: all corners of all triangles
      for (let i = 0; i < count; i += 1) {
        const index = own[from + i];
        indices[to + i] = pages[index >> 8] * PAGE_VERTICES + (index & 255);
      }
      counts[list] += count;
    }
  }

  return {
    /** `drawn` are pieces from the nearest to the farthest */
    make(drawn: Listed, get: (piece: number) => Kept | undefined, textureOf: Uint8Array) {
      counts.fill(0);
      for (let i = 0; i < drawn.count; i += 1) {
        const runs = get(drawn.items[i])?.runs ?? [];
        for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
          counts[listOf(runs[run + 1], textureOf[runs[run]])] += runs[run + 3];
        }
      }
      placeLists();

      for (let i = 0; i < drawn.count; i += 1) {
        const nearest = get(drawn.items[i]);
        const farthest = get(drawn.items[drawn.count - 1 - i]);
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
