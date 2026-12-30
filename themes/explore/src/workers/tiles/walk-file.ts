// Reads walk.bin: the floors of a map, and what somebody sees from where on them.

import { HEIGHT_STEP, type Walkable } from "../../lib/tiles/protocol.ts";
import { release } from "./buffers.ts";
import { inflateInto, inflateStart } from "./inflate.ts";

interface Description {
  low: number[];
  cell: number;
  squares: number[];
  cube: number;
  piles: number[];
  /** how many there are, with the empty one at the start */
  floors: number;
  /** cells along x, y and z */
  grid: number[];
  sets: number;
}

/** the side of the cells that say what is seen, in metres */
const VIEW_CELL = 2;

/** heights that are no further apart than this count as one, in metres */
const SAME = 0.5;

/** the description is no longer than this */
const START_BYTES = 4096;

/** unpacks the file and reads it. `groups` is how many groups of pieces the tree has */
export function readWalk(packed: Uint8Array, groups: number): Walkable {
  const start = inflateStart(packed, START_BYTES);
  const size = new DataView(start.buffer).getUint32(0, true);
  const text = new TextDecoder().decode(start.subarray(4, 4 + size));
  const about = JSON.parse(text) as Description;
  const { low, cell, squares, cube, piles, floors, grid, sets } = about;
  const counts = {
    first: squares[0] * squares[1],
    heights: floors,
    nexts: floors,
    filled: piles[0] * piles[1] * 2,
    cells: grid[0] * grid[1] * grid[2],
    sets: sets * Math.ceil(groups / 32),
  };

  let place = 4 + Math.ceil(size / 4) * 4;
  const whole = Object.values(counts).reduce((sum, count) => sum + count * 4, place);
  const file = new Uint8Array(whole);
  inflateInto(packed, file);
  /** where the next list of so many numbers starts */
  function next(count: number): [ArrayBuffer, number, number] {
    const from = place;
    place += count * 4;
    return [file.buffer, from, count];
  }

  const chains = {
    first: new Uint32Array(...next(counts.first)),
    heights: new Float32Array(...next(counts.heights)),
    nexts: new Uint32Array(...next(counts.nexts)),
  };
  const walk = {
    levels: {
      low,
      cell,
      squares,
      cube,
      piles,
      ...floorsInOrder(chains),
      filled: new Uint32Array(...next(counts.filled)).slice(),
    },
    views: {
      low,
      cell: VIEW_CELL,
      grid,
      cells: Uint16Array.from(new Uint32Array(...next(counts.cells))),
      sets: new Uint32Array(...next(counts.sets)).slice(),
    },
  };
  release(file.buffer);
  return walk;
}

/** In the file each floor says which one is the next of its square, counted from 1. Put one after the other they
 *  need no such numbers, and with the heights in small steps half of the memory. */
function floorsInOrder({
  first,
  heights,
  nexts,
}: {
  first: Uint32Array;
  heights: Float32Array;
  nexts: Uint32Array;
}) {
  // hot: half a million floors. The one at the start of the list is none
  let lowest = Number.POSITIVE_INFINITY;
  for (let floor = 1; floor < heights.length; floor += 1) {
    lowest = Math.min(lowest, heights[floor]);
  }
  const starts = new Uint32Array(first.length + 1);
  const ordered = new Uint16Array(Math.max(0, heights.length - 1));
  let count = 0;
  for (let square = 0; square < first.length; square += 1) {
    starts[square] = count;
    for (let floor = first[square]; floor > 0; floor = nexts[floor]) {
      ordered[count] = Math.round((heights[floor] - lowest) / HEIGHT_STEP);
      count += 1;
    }
  }
  starts[first.length] = count;
  return { starts, heights: ordered, lowest, usual: commonest(ordered, lowest) };
}

/** the height that most of the floor has */
function commonest(heights: Uint16Array, lowest: number) {
  const steps = SAME / HEIGHT_STEP;
  const counts = new Uint32Array(Math.ceil(0xffff / steps) + 1);
  // hot
  for (let floor = 0; floor < heights.length; floor += 1) {
    counts[Math.round(heights[floor] / steps)] += 1;
  }
  const most = counts.reduce((best, count, step) => (count > counts[best] ? step : best), 0);
  return heights.length > 0 ? lowest + most * SAME : undefined;
}
