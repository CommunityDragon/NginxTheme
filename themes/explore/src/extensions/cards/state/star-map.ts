// The constellation of a champion as the game draws it: its stars stand on a picture of the champion, on a
// hat, a sword, a glove. And what has to be there before a star. Pure, tested in tooling/cards/star-map.test.ts.
import type { Star } from "./files.ts";

/** a star on the map; x and y are shares of its width and height */
export interface Placed {
  star: Star;
  x: number;
  y: number;
}

export interface StarMap {
  stars: Placed[];
  /** the lines between them, each once */
  lines: [Placed, Placed][];
  /** where the picture lies; shares too, and more than all of the map when it is seen from closer */
  art: { left: number; top: number; width: number; height: number };
}

/** how large the picture is in the units of the stars' places; its middle is 0, 0 */
const ART = { width: 1400, height: 700 };
/** the part that shows when a constellation fills the picture: a little more, for the stars on its edges */
export const VIEW = { width: 1400, height: 760 };
/** kept free around the outermost stars */
const ROOM = 52;
/** a small constellation is seen from closer, up to here: the picture gets no sharper */
const CLOSEST = 2.4;

/** The files have each line once, on either of its stars: for a third of the champions some stars could
 *  not be reached in the direction that is written. So a line leads both ways. */
export function neighboursOf(stars: Star[]) {
  const nodes = new Map(stars.map(({ node }) => [node, new Set<number>()]));
  for (const { node, leadsTo } of stars) {
    for (const other of leadsTo) {
      if (nodes.has(other)) {
        nodes.get(node)?.add(other);
        nodes.get(other)?.add(node);
      }
    }
  }
  return nodes;
}

type Neighbours = ReturnType<typeof neighboursOf>;

/** the stars that can be reached from the first without passing `closed`, in steps from it */
function stepsFrom(first: number, neighbours: Neighbours, closed?: number) {
  const steps = new Map([[first, 0]]);
  const next = [first];
  for (const node of next) {
    for (const other of neighbours.get(node) ?? []) {
      if (!steps.has(other) && other !== closed) {
        steps.set(other, (steps.get(node) ?? 0) + 1);
        next.push(other);
      }
    }
  }
  return steps;
}

/** the stars of which one has to be there before this one, the nearest to the first star in front; none
 *  for the first */
export function openedBy(stars: Star[], node: number): number[] {
  const [first] = stars;
  if (!first || first.node === node) {
    return [];
  }
  const neighbours = neighboursOf(stars);
  const reached = stepsFrom(first.node, neighbours, node);
  return [...(neighbours.get(node) ?? [])]
    .filter((other) => reached.has(other))
    .sort((a, b) => (reached.get(a) ?? 0) - (reached.get(b) ?? 0));
}

/** the ends of the stars in one direction */
const spanOf = (places: number[]) => [Math.min(...places), Math.max(...places)] as const;

/** where the view starts: with the stars in its middle, and not far beyond the picture */
function startOf([least, most]: readonly [number, number], size: number, whole: number) {
  const middle = (least + most) / 2;
  const furthest = Math.max(0, whole / 2 + ROOM - size / 2);
  return Math.min(furthest, Math.max(-furthest, middle)) - size / 2;
}

/** the stars where the game has them, and the picture under them */
export function starMap(stars: Star[]): StarMap {
  // on the ground of the game's map: its second number is a height over it, and the third goes up here
  const places = stars.map(({ position: [x, , up] }) => ({ x, y: -up }));
  const across = spanOf(places.map(({ x }) => x));
  const down = spanOf(places.map(({ y }) => y));

  const zoom = Math.min(
    CLOSEST,
    VIEW.width / (across[1] - across[0] + 2 * ROOM),
    VIEW.height / (down[1] - down[0] + 2 * ROOM),
  );
  const width = VIEW.width / zoom;
  const height = VIEW.height / zoom;
  const left = startOf(across, width, ART.width);
  const top = startOf(down, height, ART.height);

  const placed = new Map(
    stars.map((star, index): [number, Placed] => {
      const { x, y } = places[index];
      return [star.node, { star, x: (x - left) / width, y: (y - top) / height }];
    }),
  );
  const lines = stars.flatMap(({ node, leadsTo }) =>
    leadsTo.flatMap((other): [Placed, Placed][] => {
      const from = placed.get(node);
      const to = placed.get(other);
      return from && to ? [[from, to]] : [];
    }),
  );

  const art = {
    left: (-ART.width / 2 - left) / width,
    top: (-ART.height / 2 - top) / height,
    width: ART.width / width,
    height: ART.height / height,
  };
  return { stars: [...placed.values()], lines, art };
}
