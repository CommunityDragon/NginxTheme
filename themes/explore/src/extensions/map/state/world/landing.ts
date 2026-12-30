// Where one stands and which way one looks when one comes down into a map.
import type { Floors } from "./floors.ts";
import { EYES, type Eyes } from "./walk.ts";

/** so many directions are tried, and one sees so many metres at most */
const HEADINGS = 36;
const FARTHEST = 30;
/** a place from where one sees less than this is a corner, or the inside of a wall */
const OPEN = 7;
/** how far away another place is looked for, in metres, and in how many directions */
const RINGS = [1.5, 3, 5, 8];
const SIDES = 8;
/** how much higher or lower it may be, in metres: a place that is far off is taken when there is no other */
const STEPS = [1.5, 4, 8];

const circle = (count: number) =>
  Array.from({ length: count }, (_, i) => (i / count) * 2 * Math.PI);

/** the direction in which one sees the farthest, and how far that is */
export function openTurn(floors: Floors, eyes: number[]) {
  const turns = circle(HEADINGS);
  const views = turns.map((turn) => floors.view(eyes, turn, FARTHEST));
  // what is beside it counts too: a gap in a wall is not a view
  const width = (i: number) =>
    [-2, -1, 0, 1, 2].reduce((sum, k) => sum + views[(i + k + HEADINGS) % HEADINGS], 0);
  const best = views.reduce((most, _, i) => (width(i) > width(most) ? i : most), 0);
  return { turn: turns[best], far: width(best) / 5 };
}

/** comes down at a place of the map (its ground), or beside it when that is a corner. Without `turn` one
 *  looks where the most is to be seen */
export function landAt([x, y, z]: number[], floors: Floors | undefined, turn?: number): Eyes {
  const hover: Eyes = { place: [x, y + EYES, z], turn: turn ?? 0, tilt: 0 };
  if (!floors) {
    return hover;
  }
  const around = RINGS.flatMap((ring) =>
    circle(SIDES).map((side) => [x + ring * Math.sin(side), z + ring * Math.cos(side)]),
  );

  let first: Eyes | undefined;
  for (const most of STEPS) {
    for (const [spotX, spotZ] of [[x, z], ...around]) {
      const ground = floors.closest(spotX, spotZ, y);
      if (ground !== undefined && Math.abs(ground - y) < most) {
        const place = [spotX, ground + EYES, spotZ];
        const open = openTurn(floors, place);
        const eyes = { place, turn: turn ?? open.turn, tilt: 0 };
        if (open.far >= OPEN) {
          return eyes;
        }
        first ??= eyes;
      }
    }
  }
  return first ?? hover;
}
