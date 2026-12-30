// Where one can stand on a map, and what is in the way of the eye there. The file says nothing about it, so
// the triangles of the map are measured: the flat ones are floors, and all of them are in the way. Trees and
// fences, whose pictures have holes, are neither.
import type { GlbFile } from "../../lib/scene/glb-reader.ts";
import type { Box } from "../../lib/scene/sight.ts";
import type { Levels } from "./protocol.ts";
import { ballOf, type Thing } from "./scene.ts";

/** a floor is known for every square of so many metres */
const CELL = 0.25;
/** what is in the way is known for every cube of so many metres, and for so many of them on each other */
const CUBE = 0.5;
const CUBES_HIGH = 64;
/** the triangles are measured at points so far apart: close enough to meet every square */
const STEP = 0.18;
/** a larger triangle is cut in halves first, and those outside the map are left out */
const LONGEST_EDGE = 8;
/** how much of its way a floor's normal goes up: about 53 degrees is the steepest */
const FLAT = 0.6;
/** two floors this close to each other are one */
const SAME_FLOOR = 0.1;
/** how many floors there is room for at first */
const FIRST_ROOM = 1 << 16;

export function measureFloors(file: GlbFile, things: Thing[], area: Box): Levels {
  const { add, done } = createLevels(area);
  const corners = new Float64Array(9);

  for (const thing of things) {
    const near = thing.places.filter(
      (place) => !place.isDistant && touches(area, ballOf(thing, place.world)),
    );
    if (thing.look.look !== "solid" || near.length === 0) {
      continue;
    }
    const positions = file.numbers(thing.primitive.attributes.POSITION ?? -1);
    const indices = file.numbers(thing.primitive.indices);
    for (const { world } of near) {
      // hot: millions of triangles
      for (let first = 0; first < indices.length; first += 3) {
        for (let corner = 0; corner < 3; corner += 1) {
          const at = indices[first + corner] * 3;
          const [x, y, z] = [positions[at], positions[at + 1], positions[at + 2]];
          for (let k = 0; k < 3; k += 1) {
            corners[corner * 3 + k] =
              world[k] * x + world[k + 4] * y + world[k + 8] * z + world[k + 12];
          }
        }
        add(corners);
      }
    }
  }
  return done();
}

const touches = ({ low, high }: Box, { middle, radius }: { middle: number[]; radius: number }) =>
  middle.every((value, k) => value + radius > low[k] && value - radius < high[k]);

/** collects the triangles of an area as floors and as what is in the way */
export function createLevels({ low, high }: Box) {
  const along = (side: number) => [0, 2].map((k) => Math.ceil((high[k] - low[k]) / side) + 1);
  const squares = along(CELL);
  const piles = along(CUBE);
  const first = new Uint32Array(squares[0] * squares[1]);
  let heights = new Float32Array(FIRST_ROOM);
  let nexts = new Uint32Array(FIRST_ROOM);
  let count = 0;
  const filled = new Uint32Array(piles[0] * piles[1] * 2);

  function addFloor(square: number, y: number) {
    for (let floor = first[square]; floor > 0; floor = nexts[floor]) {
      if (Math.abs(heights[floor] - y) < SAME_FLOOR) {
        return;
      }
    }
    count += 1;
    if (count === heights.length) {
      const [longer, longerNexts] = [new Float32Array(count * 2), new Uint32Array(count * 2)];
      longer.set(heights);
      longerNexts.set(nexts);
      [heights, nexts] = [longer, longerNexts];
    }
    heights[count] = y;
    nexts[count] = first[square];
    first[square] = count;
  }

  /** one point of a triangle */
  function addPoint(x: number, y: number, z: number, isFloor: boolean) {
    const [aside, up, deep] = [x - low[0], y - low[1], z - low[2]];
    const across = Math.floor(aside / CELL);
    const down = Math.floor(deep / CELL);
    if (across < 0 || down < 0 || across >= squares[0] || down >= squares[1]) {
      return;
    }
    if (isFloor) {
      addFloor(down * squares[0] + across, y);
    }
    const cube = Math.floor(up / CUBE);
    if (cube >= 0 && cube < CUBES_HIGH) {
      const pile = Math.floor(deep / CUBE) * piles[0] + Math.floor(aside / CUBE);
      filled[pile * 2 + (cube >> 5)] |= 1 << (cube & 31);
    }
  }

  /** a triangle that is small enough, point by point */
  function measure(t: Float64Array, at: number, isFloor: boolean) {
    const [ax, ay, az] = [t[at + 3] - t[at], t[at + 4] - t[at + 1], t[at + 5] - t[at + 2]];
    const [bx, by, bz] = [t[at + 6] - t[at], t[at + 7] - t[at + 1], t[at + 8] - t[at + 2]];
    const longest = Math.sqrt(Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz));
    const steps = Math.max(1, Math.ceil(longest / STEP));
    for (let i = 0; i <= steps; i += 1) {
      for (let j = 0; i + j <= steps; j += 1) {
        const [u, v] = [i / steps, j / steps];
        addPoint(
          t[at] + ax * u + bx * v,
          t[at + 1] + ay * u + by * v,
          t[at + 2] + az * u + bz * v,
          isFloor,
        );
      }
    }
  }

  function isOutside(t: Float64Array, at: number) {
    for (let k = 0; k < 3; k += 1) {
      const [a, b, c] = [t[at + k], t[at + 3 + k], t[at + 6 + k]];
      if (Math.max(a, b, c) < low[k] || Math.min(a, b, c) > high[k]) {
        return true;
      }
    }
    return false;
  }

  /** triangles that wait to be cut */
  const waiting = new Float64Array(9 * 64);

  return {
    /** measures the triangle with these three corners */
    add(corners: Float64Array) {
      const isFloor = isFlat(corners);
      waiting.set(corners);
      let left = 1;
      while (left > 0) {
        left -= 1;
        const at = left * 9;
        if (isOutside(waiting, at)) {
          continue;
        }
        const edge = longEdge(waiting, at);
        if (edge < 0) {
          measure(waiting, at, isFloor);
        } else {
          cut(waiting, at, edge);
          left += 2;
        }
      }
    },
    done: (): Levels => ({
      low,
      cell: CELL,
      squares,
      first,
      heights: heights.slice(0, count + 1),
      nexts: nexts.slice(0, count + 1),
      cube: CUBE,
      piles,
      filled,
    }),
  };
}

function isFlat(t: Float64Array) {
  const [ax, ay, az] = [t[3] - t[0], t[4] - t[1], t[5] - t[2]];
  const [bx, by, bz] = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
  const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  return Math.abs(y) > FLAT * Math.sqrt(x * x + y * y + z * z);
}

/** which edge of a triangle is the longest, by the corner it starts at; -1 when none is too long */
function longEdge(t: Float64Array, at: number) {
  let longest = LONGEST_EDGE * LONGEST_EDGE;
  let edge = -1;
  for (let corner = 0; corner < 3; corner += 1) {
    const [from, to] = [at + corner * 3, at + ((corner + 1) % 3) * 3];
    const [x, y, z] = [t[from] - t[to], t[from + 1] - t[to + 1], t[from + 2] - t[to + 2]];
    const square = x * x + y * y + z * z;
    if (square > longest) {
      longest = square;
      edge = corner;
    }
  }
  return edge;
}

/** cuts a triangle through the middle of an edge; the second half goes after it */
function cut(t: Float64Array, at: number, edge: number) {
  const [from, to] = [edge * 3, ((edge + 1) % 3) * 3];
  t.copyWithin(at + 9, at, at + 9);
  for (let k = 0; k < 3; k += 1) {
    const middle = (t[at + from + k] + t[at + to + k]) / 2;
    t[at + to + k] = middle;
    t[at + 9 + from + k] = middle;
  }
}
