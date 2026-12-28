// Which items of two lists belong together: lines of a text, or the entries of a JSON list.

type Pair = [before: number, after: number];
/** a part of both lists, up to but not including the ends */
type Block = [beforeStart: number, beforeEnd: number, afterStart: number, afterEnd: number];

/** a block up to this many cells is compared item by item */
const SMALL = 1_000_000;

/** pairs of equal items, in the order of both lists. Items that are in each list once hold the rest
 *  in place ("patience diff"), so a long file takes no longer than reading it */
export function align(before: string[], after: string[]): Pair[] {
  const pairs: Pair[] = [];
  const blocks: Block[] = [[0, before.length, 0, after.length]];

  for (let block = blocks.pop(); block; block = blocks.pop()) {
    let [beforeStart, beforeEnd, afterStart, afterEnd] = block;
    while (
      beforeStart < beforeEnd &&
      afterStart < afterEnd &&
      before[beforeStart] === after[afterStart]
    ) {
      pairs.push([beforeStart, afterStart]);
      beforeStart += 1;
      afterStart += 1;
    }
    while (
      beforeStart < beforeEnd &&
      afterStart < afterEnd &&
      before[beforeEnd - 1] === after[afterEnd - 1]
    ) {
      beforeEnd -= 1;
      afterEnd -= 1;
      pairs.push([beforeEnd, afterEnd]);
    }
    if (beforeStart === beforeEnd || afterStart === afterEnd) {
      continue;
    }

    const rest: Block = [beforeStart, beforeEnd, afterStart, afterEnd];
    const anchors = inOrder(onlyOnce(before, after, rest));
    if (anchors.length > 0) {
      blocks.push(...between(anchors, rest));
    } else if ((beforeEnd - beforeStart) * (afterEnd - afterStart) <= SMALL) {
      pairs.push(...longestCommon(before, after, rest));
    }
  }
  return pairs.sort((a, b) => a[0] - b[0]);
}

/** items that both parts have exactly once, in the order of the old list */
function onlyOnce(before: string[], after: string[], block: Block): Pair[] {
  const [beforeStart, beforeEnd, afterStart, afterEnd] = block;
  const oldPlaces = places(before, beforeStart, beforeEnd);
  const newPlaces = places(after, afterStart, afterEnd);
  const pairs: Pair[] = [];
  for (const [item, place] of oldPlaces) {
    const newPlace = newPlaces.get(item);
    if (place >= 0 && newPlace !== undefined && newPlace >= 0) {
      pairs.push([place, newPlace]);
    }
  }
  return pairs;
}

const TWICE = -1;

/** item -> where it is, TWICE when it is there more often */
function places(list: string[], start: number, end: number) {
  const found = new Map<string, number>();
  for (let i = start; i < end; i += 1) {
    found.set(list[i], found.has(list[i]) ? TWICE : i);
  }
  return found;
}

/** the longest run of pairs that goes up in both lists */
function inOrder(pairs: Pair[]): Pair[] {
  /** the last pair of the best run of each length, and the pair before each one */
  const ends: number[] = [];
  const previous: number[] = [];
  for (const [index, [, place]] of pairs.entries()) {
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (pairs[ends[middle]][1] < place) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    previous[index] = low > 0 ? ends[low - 1] : -1;
    ends[low] = index;
  }

  const run: Pair[] = [];
  for (let index = ends.at(-1) ?? -1; index >= 0; index = previous[index]) {
    run.push(pairs[index]);
  }
  return run.reverse();
}

/** the blocks from one anchor to the next; an anchor starts its block, which pairs it */
function between(anchors: Pair[], [beforeStart, beforeEnd, afterStart, afterEnd]: Block): Block[] {
  const starts: Pair[] = [[beforeStart, afterStart], ...anchors];
  return starts.map(([oldStart, newStart], index) => {
    const [oldEnd, newEnd] = starts[index + 1] ?? [beforeEnd, afterEnd];
    return [oldStart, oldEnd, newStart, newEnd];
  });
}

/** the longest common part of two short lists, cell by cell */
function longestCommon(before: string[], after: string[], block: Block): Pair[] {
  const [beforeStart, beforeEnd, afterStart, afterEnd] = block;
  const height = beforeEnd - beforeStart;
  const width = afterEnd - afterStart;
  // how much is common from each cell on
  const common = Array.from({ length: height + 1 }, () => new Uint32Array(width + 1));
  for (let i = height - 1; i >= 0; i -= 1) {
    for (let j = width - 1; j >= 0; j -= 1) {
      common[i][j] =
        before[beforeStart + i] === after[afterStart + j]
          ? common[i + 1][j + 1] + 1
          : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }

  const pairs: Pair[] = [];
  let i = 0;
  let j = 0;
  while (i < height && j < width) {
    if (before[beforeStart + i] === after[afterStart + j]) {
      pairs.push([beforeStart + i, afterStart + j]);
      i += 1;
      j += 1;
    } else if (common[i + 1][j] >= common[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
}
