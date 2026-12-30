// Reads walk.bin: the floors of a map, and what somebody sees from where on them.
import { FormatError } from "../../lib/scene/bytes.ts";
import type { Walkable } from "./protocol.ts";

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

/** `groups` is how many groups of pieces the tree has */
export function readWalk(buffer: ArrayBuffer, groups: number): Walkable {
  const size = new DataView(buffer).getUint32(0, true);
  const text = new TextDecoder().decode(new Uint8Array(buffer, 4, size));
  const { low, cell, squares, cube, piles, floors, grid, sets } = JSON.parse(text) as Description;

  let place = 4 + Math.ceil(size / 4) * 4;
  /** where the next list of so many numbers starts */
  function next(count: number): [ArrayBuffer, number, number] {
    const start = place;
    place += count * 4;
    if (place > buffer.byteLength) {
      throw new FormatError("the floors of a map end too soon");
    }
    return [buffer, start, count];
  }
  return {
    levels: {
      low,
      cell,
      squares,
      cube,
      piles,
      first: new Uint32Array(...next(squares[0] * squares[1])),
      heights: new Float32Array(...next(floors)),
      nexts: new Uint32Array(...next(floors)),
      filled: new Uint32Array(...next(piles[0] * piles[1] * 2)),
    },
    views: {
      low,
      cell: VIEW_CELL,
      grid,
      cells: new Uint32Array(...next(grid[0] * grid[1] * grid[2])),
      sets: new Uint32Array(...next(sets * Math.ceil(groups / 32))),
    },
  };
}
