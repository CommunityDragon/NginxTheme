// Puts the names of the places where they are on the picture of the map. Where two would lie on each other the
// one that matters less is left out.
import type { Matrix } from "../../../../lib/scene/matrix.ts";

/** how high over the ground a name stands, in metres */
const HEIGHT = 2;
/** what is free around a name, in pixels */
const GAP = 3;

/** what has a name over the map */
export interface Named {
  name: string;
  /** the lang attribute of the name, when it is not in the page's language */
  lang?: string;
  /** x, the height and z */
  position: number[];
}

/** what players of VALORANT look for first */
const FIRST = [/\bsite$/i, /\bspawn$/i];

/** the middle of a name's lower edge on the picture, in pixels; undefined behind the camera */
export function pointOf(matrix: Matrix, [x, y, z]: number[], [width, height]: number[]) {
  const row = (k: number) =>
    matrix[k] * x + matrix[k + 4] * (y + HEIGHT) + matrix[k + 8] * z + matrix[k + 12];
  const depth = row(3);
  if (depth <= 0) {
    return undefined;
  }
  return [(row(0) / depth + 1) * 0.5 * width, (1 - row(1) / depth) * 0.5 * height];
}

/** the order in which its places get their names */
export const rankOf = ({ name, english = name }: { name: string; english?: string }) => {
  const rank = FIRST.findIndex((pattern) => pattern.test(english));
  return rank < 0 ? FIRST.length : rank;
};

interface Spot {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const isFree = (spot: Spot, taken: Spot[]) =>
  taken.every(
    ({ left, right, top, bottom }) =>
      spot.right + GAP < left ||
      spot.left > right + GAP ||
      spot.bottom + GAP < top ||
      spot.top > bottom + GAP,
  );

/** `rank` says which names matter more: those with a lower number */
export function createLabels<Place extends Named>(rank: (place: Place) => number) {
  let box: HTMLElement | undefined;
  let sizes: number[][] = [];

  return {
    /** the box over the picture whose children are the names, in the order of the places */
    attach(element: HTMLElement | null) {
      box = element ?? undefined;
      sizes = [];
    },
    /** moves the names to their places */
    place(matrix: Matrix, places: Place[]) {
      const names = [...(box?.children ?? [])] as HTMLElement[];
      if (!box || names.length !== places.length) {
        return;
      }
      if (sizes.length !== names.length) {
        sizes = names.map(({ offsetWidth, offsetHeight }) => [offsetWidth, offsetHeight]);
      }
      const picture = [box.clientWidth, box.clientHeight];
      const taken: Spot[] = [];
      const order = places.map((_, i) => i).sort((a, b) => rank(places[a]) - rank(places[b]));

      for (const i of order) {
        const point = pointOf(matrix, places[i].position, picture);
        const [width, height] = sizes[i];
        const [x, y] = point ?? [-1, -1];
        const spot = { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y };
        const isInside = spot.left > 0 && spot.right < picture[0] && spot.top > 0 && y < picture[1];
        const isShown = isInside && isFree(spot, taken);
        names[i].style.visibility = isShown ? "visible" : "hidden";
        if (isShown) {
          taken.push(spot);
          names[i].style.transform = `translate(${spot.left}px, ${spot.top}px)`;
        }
      }
    },
  };
}
