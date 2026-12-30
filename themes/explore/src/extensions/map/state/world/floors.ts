// Where one can stand on a map, and how far one can see from there, as its file says (workers/tiles/walk-file.ts).
import { HEIGHT_STEP, type Levels } from "../../../../workers/tiles/protocol.ts";

/** how high a step one can take, in metres */
const STAIR = 0.55;
/** a floor further down than this is not one that somebody comes to by walking */
const DEEPEST = 14;
/** so many cubes of a pile are in one number */
const HALF = 32;
/** heights that are no further apart than this count as one, in metres */
const SAME = 0.5;

export interface Floors {
  /** the height of the floor under feet that are so high; undefined where there is none */
  under(x: number, z: number, feet: number): number | undefined;
  /** the floor there whose height is the closest to this one */
  closest(x: number, z: number, y: number): number | undefined;
  /** the height that most of the floor has */
  usual: number | undefined;
  /** how many metres one can look from an eye into a direction (as a camera turns), `most` at most */
  view(eye: number[], turn: number, most: number): number;
}

export function floorsOf(levels: Levels): Floors {
  const { low, cell, squares, starts, heights, lowest, cube, piles, filled } = levels;

  /** all floors above each other at a place */
  function* floorsAt(x: number, z: number) {
    const across = Math.floor((x - low[0]) / cell);
    const deep = Math.floor((z - low[2]) / cell);
    if (across >= 0 && deep >= 0 && across < squares[0] && deep < squares[1]) {
      const square = deep * squares[0] + across;
      for (let floor = starts[square]; floor < starts[square + 1]; floor += 1) {
        yield lowest + heights[floor] * HEIGHT_STEP;
      }
    }
  }

  function isFilled(x: number, y: number, z: number) {
    const across = Math.floor((x - low[0]) / cube);
    const deep = Math.floor((z - low[2]) / cube);
    const up = Math.floor((y - low[1]) / cube);
    const isInside = across >= 0 && deep >= 0 && across < piles[0] && deep < piles[1];
    if (!isInside || up < 0 || up >= HALF * 2) {
      return false;
    }
    const half = filled[(deep * piles[0] + across) * 2 + Math.floor(up / HALF)];
    return (half & (1 << (up % HALF))) !== 0;
  }

  return {
    under(x, z, feet) {
      const highest = Math.max(
        Number.NEGATIVE_INFINITY,
        ...[...floorsAt(x, z)].filter((height) => height <= feet + STAIR),
      );
      return highest > feet - DEEPEST ? highest : undefined;
    },
    closest(x, z, y) {
      const [closest] = [...floorsAt(x, z)].sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
      return closest;
    },
    usual: commonest(levels),
    view([x, y, z], turn, most) {
      // a camera looks away from where its back points (lib/scene/view)
      const [aside, ahead] = [-Math.sin(turn), -Math.cos(turn)];
      for (let away = cube; away < most; away += cube / 2) {
        if (isFilled(x + aside * away, y, z + ahead * away)) {
          return away;
        }
      }
      return most;
    },
  };
}

/** hot: half a million floors */
function commonest({ heights, lowest }: Levels) {
  const steps = SAME / HEIGHT_STEP;
  const counts = new Uint32Array(Math.ceil(0xffff / steps) + 1);
  for (const height of heights) {
    counts[Math.round(height / steps)] += 1;
  }
  const most = counts.reduce((best, count, step) => (count > counts[best] ? step : best), 0);
  return heights.length > 0 ? lowest + most * SAME : undefined;
}
