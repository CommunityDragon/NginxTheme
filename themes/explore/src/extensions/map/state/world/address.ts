// What the page's address says to show: ?view=map&map=ascent, and in the hash where the camera is, kept up to
// date so that a link shows the same spot. From above and round a stage it is the point that the camera looks
// at, how far away it is, turned and tilted: #at=56.4,3.2,19.9,128.9,168,62. For who walks it is the place of
// their eyes, and where they look: #eyes=20.1,5.6,8,240,4. Metres and degrees.
import type { Spot } from "../../../../lib/viewer/camera.ts";
import type { Eyes } from "./walk.ts";

/** where the camera is: of the three at most one */
export interface Stay {
  spot?: Spot;
  eyes?: Eyes;
}

export interface Picked extends Stay {
  /** the key of the map, "" for the one that the page opens with */
  map: string;
}

const DEGREES = 180 / Math.PI;

export function readAddress({ search, hash }: Pick<Location, "search" | "hash">): Picked {
  const map = new URLSearchParams(search).get("map") ?? "";
  const place = new URLSearchParams(hash.replace(/^#/, ""));
  const [x, y, z, distance, turn, tilt] = numbersIn(place.get("at"), 6);
  const [eyeX, eyeY, eyeZ, eyeTurn, eyeTilt] = numbersIn(place.get("eyes"), 5);
  return {
    map: /^\w+$/.test(map) ? map.toLowerCase() : "",
    spot:
      tilt === undefined
        ? undefined
        : { target: [x, y, z], distance, turn: turn / DEGREES, tilt: tilt / DEGREES },
    eyes:
      eyeTilt === undefined
        ? undefined
        : { place: [eyeX, eyeY, eyeZ], turn: eyeTurn / DEGREES, tilt: eyeTilt / DEGREES },
  };
}

/** so many numbers, or none */
function numbersIn(text: string | null, count: number) {
  const numbers = (text || "none").split(",").map(Number);
  return numbers.length === count && numbers.every(Number.isFinite) ? numbers : [];
}

/** the page's address for it, on its own folder */
export function writeAddress({ map, spot, eyes }: Picked) {
  const query = new URLSearchParams({ view: "map", ...(map && { map }) });
  const places = eyes
    ? `#eyes=${textOf(eyes.place, eyes)}`
    : spot && `#at=${textOf([...spot.target, spot.distance], spot)}`;
  return `?${query}${places ?? ""}`;
}

const textOf = (metres: number[], { turn, tilt }: { turn: number; tilt: number }) => {
  const degrees = ((turn * DEGREES) % 360) + (turn < 0 ? 360 : 0);
  return [
    ...metres.map((value) => Math.round(value * 100) / 100),
    Math.round(degrees) % 360,
    Math.round(tilt * DEGREES),
  ].join(",");
};
