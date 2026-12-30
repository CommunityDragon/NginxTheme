// What walls hide from who walks. The file of a map says it for each cell of its floor, and not for every piece
// but for groups of them: a piece below one is hidden with it, and one above shows while any group below shows.
import type { Tree, Views } from "../../../../workers/tiles/protocol.ts";

const BITS = 32;

export type Hidden = ReturnType<typeof createHidden>;

export function createHidden({ children, groups }: Pick<Tree, "children" | "groups">) {
  /** the group that decides for a piece, counted from 1; 0 for one above them, and one in no group */
  const groupOf = new Uint32Array(children.length);
  /** pieces above the groups, each before the one that it hangs on */
  const above: number[] = [];
  groups.forEach((piece, group) => {
    markBelow(piece, group + 1);
  });
  children.forEach((child, piece) => {
    if (child > 0 && groupOf[piece] === 0) {
      above.unshift(piece);
    }
  });

  /** whether a piece shows, for those above the groups */
  const shows = new Uint8Array(children.length).fill(1);
  let views: Views | undefined;
  /** the set of what is seen from where one is; in the first one everything is */
  let current = 0;
  const words = Math.ceil(groups.length / BITS);

  function markBelow(piece: number, group: number) {
    groupOf[piece] = group;
    const child = children[piece];
    if (child > 0) {
      markBelow(child, group);
      markBelow(child + 1, group);
    }
  }

  function isGroupSeen(group: number) {
    const word = views?.sets[current * words + Math.floor(group / BITS)] ?? 0;
    return (word & (1 << (group % BITS))) !== 0;
  }

  const isHidden = (piece: number) =>
    current > 0 && (groupOf[piece] > 0 ? !isGroupSeen(groupOf[piece] - 1) : shows[piece] === 0);

  return {
    isHidden,
    setViews(known: Views | undefined) {
      views = known;
      current = 0;
    },
    /** somebody's feet are here now, or nobody walks; whether other things are hidden now */
    stand(feet: ArrayLike<number> | undefined) {
      const set = feet && views ? setAt(views, feet) : 0;
      if (set === current) {
        return false;
      }
      current = set;
      // a piece comes after those above it, so what is below one is known first
      for (const piece of above) {
        const child = children[piece];
        shows[piece] = isHidden(child) && isHidden(child + 1) ? 0 : 1;
      }
      return true;
    },
  };
}

/** the set of the cell at a place, 0 outside the map */
function setAt({ low, cell, grid, cells }: Views, feet: ArrayLike<number>) {
  const [x, y, z] = [0, 1, 2].map((k) => Math.floor((feet[k] - low[k]) / cell));
  const isInside = [x, y, z].every((place, k) => place >= 0 && place < grid[k]);
  return isInside ? cells[x + grid[0] * (z + grid[2] * y)] : 0;
}
