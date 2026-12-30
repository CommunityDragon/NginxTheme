// The colours Teamfight Tactics has for what a champion costs.

/** by the cost in gold, from 1 on; there was a 6 in set 13 only */
const COLORS = ["#9aa4af", "#1bc660", "#3c8bff", "#c440da", "#ffb93b", "#f0506e"];

/** a champion's ring and the dot beside its cost; one that costs more than any before has the last colour, and
 *  nothing has none */
export const costColor = (cost: number): string | undefined =>
  COLORS[Math.min(cost, COLORS.length) - 1];
