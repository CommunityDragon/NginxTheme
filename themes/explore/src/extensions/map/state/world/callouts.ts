// The callouts of a map also tell how high its ground is, for each stands on it. Only a few do not: the
// game's files have them on a pillar, or on the roof over their place. Those round them give them away.
import type { Callout } from "./games.ts";

/** so many round a callout say how high the ground is there */
const ROUND = 4;
/** one that is so much higher than those stands on something, in metres */
const RAISED = 4;
/** and one that is even that much higher is on the roof over its place */
const ON_ROOF = 10;

/** the callouts from the closest to the farthest */
function byDistance(places: Callout[], x: number, z: number) {
  const away = ({ position }: Callout) => Math.hypot(position[0] - x, position[2] - z);
  return [...places].sort((one, other) => away(one) - away(other));
}

/** how much higher a callout is than those round it */
function rise(callout: Callout, places: Callout[]) {
  const [x, y, z] = callout.position;
  const others = places.filter((place) => place !== callout);
  const heights = byDistance(others, x, z)
    .slice(0, ROUND)
    .map(({ position }) => position[1])
    .sort((one, other) => one - other);
  return heights.length < ROUND ? 0 : y - (heights[1] + heights[2]) / 2;
}

/** where one stands at a callout */
export function footOf(callout: Callout, places: Callout[]) {
  const [x, y, z] = callout.position;
  const higher = rise(callout, places);
  return [x, higher > ON_ROOF ? y - higher : y, z];
}

/** where one stands at the callout that is the closest to a place, undefined for a map without */
export function footNear(places: Callout[], x: number, z: number) {
  const [closest] = byDistance(places, x, z);
  return closest && footOf(closest, places);
}

/** the callouts that are on the ground */
export const onGround = (places: Callout[]) =>
  places.filter((callout) => rise(callout, places) < RAISED);
