// The constellation of a champion as a map: how far each star is from the first one, where it stands, and
// what has to be there before it. Pure, tested in tooling/cards/star-map.test.ts.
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
  /** the most stars above each other */
  rows: number;
  columns: number;
}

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

const average = (numbers: number[]) =>
  numbers.reduce((sum, number) => sum + number, 0) / numbers.length;

/** a column of stars for each step from the first one */
function columnsOf(stars: Star[], steps: Map<number, number>) {
  const columns: Star[][] = [];
  for (const star of stars) {
    // one without any line stands at the start
    const at = steps.get(star.node) ?? 0;
    columns[at] ??= [];
    columns[at].push(star);
  }
  return columns;
}

/** how high each star stands, 0 to 1. Some rounds in both directions: the stars of a column settle beside
 *  those they hang on */
function settle(columns: Star[][], neighbours: Neighbours, steps: Map<number, number>) {
  const height = new Map<number, number>();
  const placeColumn = (column: Star[]) =>
    column.forEach(({ node }, index) => {
      height.set(node, (index + 1) / (column.length + 1));
    });
  columns.forEach(placeColumn);

  const wishOf = ({ node }: Star) => {
    const near = [...(neighbours.get(node) ?? [])]
      .filter((other) => steps.get(other) !== steps.get(node))
      .map((other) => height.get(other) ?? 0.5);
    return near.length > 0 ? average(near) : (height.get(node) ?? 0.5);
  };

  const back = [...columns].reverse();
  for (const order of [columns, back, columns, back, columns]) {
    for (const column of order) {
      const wish = new Map(column.map((star) => [star, wishOf(star)]));
      column.sort((a, b) => (wish.get(a) ?? 0) - (wish.get(b) ?? 0) || a.node - b.node);
      placeColumn(column);
    }
  }
  return height;
}

/** a chain of single stars goes up and down a little, as on the game's own map */
function swayOf(column: Star[], index: number) {
  if (column.length > 1 || index === 0) {
    return 0;
  }
  return index % 2 === 0 ? 0.09 : -0.09;
}

/** a column for each step from the first star; in it each star is close to those it hangs on */
export function starMap(stars: Star[]): StarMap {
  if (stars.length === 0) {
    return { stars: [], lines: [], rows: 0, columns: 0 };
  }
  const neighbours = neighboursOf(stars);
  const steps = stepsFrom(stars[0].node, neighbours);
  const columns = columnsOf(stars, steps);
  const height = settle(columns, neighbours, steps);

  const placed = new Map<number, Placed>();
  columns.forEach((column, index) => {
    for (const star of column) {
      const y = (height.get(star.node) ?? 0.5) + swayOf(column, index);
      placed.set(star.node, { star, x: (index + 0.5) / columns.length, y });
    }
  });

  const lines = stars.flatMap(({ node, leadsTo }) =>
    leadsTo.flatMap((other): [Placed, Placed][] => {
      const from = placed.get(node);
      const to = placed.get(other);
      return from && to ? [[from, to]] : [];
    }),
  );
  return {
    stars: [...placed.values()],
    lines,
    rows: Math.max(...columns.map((column) => column.length)),
    columns: columns.length,
  };
}
