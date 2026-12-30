// The way of the camera from one place to another, such as from above a map down to a street of it.
import { axes, type Shot } from "../../../../lib/scene/view.ts";
import { turnBetween } from "../flight.ts";

/** how long it takes, in seconds */
const LONG = 0.9;

/** a camera at its own place, whatever it circles */
function eyeOf({ target, turn, tilt, distance, ...shot }: Shot) {
  const [, , back] = axes(turn, tilt);
  const { near = distance / 50, far = distance * 50, angle } = shot;
  return {
    place: target.map((value, k) => value + back[k] * distance),
    turn,
    tilt,
    near,
    far,
    angle,
  };
}

/** starts at `from`; `at` gives the camera so many seconds later on its way to `goal`, which can move, or
 *  undefined once it is there */
export function createGlide(from: Shot) {
  const start = eyeOf(from);
  let passed = 0;
  return (seconds: number, goal: Shot): Shot | undefined => {
    passed += seconds;
    if (passed >= LONG) {
      return undefined;
    }
    const time = passed / LONG;
    const share = time * time * (3 - 2 * time);
    const end = eyeOf(goal);
    const between = (one: number, other: number) => one + (other - one) * share;
    // the nearest and the farthest that it sees are a thousand times as much from above
    const grow = (one: number, other: number) => one * (other / one) ** share;

    return {
      target: start.place.map((value, k) => between(value, end.place[k])),
      turn: start.turn + turnBetween(start.turn, end.turn) * share,
      tilt: between(start.tilt, end.tilt),
      distance: 0,
      angle: between(start.angle, end.angle),
      aspect: goal.aspect,
      near: Math.min(grow(start.near, end.near), end.near * 4),
      far: grow(start.far, end.far),
    };
  };
}
