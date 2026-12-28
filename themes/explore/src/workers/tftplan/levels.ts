// A trait's breakpoints out of the game's effect list. The game repeats a breakpoint for the
// trait's second side (3, 5, 3, 5) or for a bonus on top of it (7, 7), and starts at 0 for a
// trait any unit turns on.

/** one entry of a trait's `effects` in cdragon/tft/<locale>.json */
export interface TraitEffect {
  /** units it needs */
  minUnits?: number | null;
  /** its tier's colour, as a number */
  style?: number;
}

/** each breakpoint once with its first style, lowest first */
export function traitLevels(effects: TraitEffect[]): { units: number[]; styles: number[] } {
  const styleByUnits = new Map<number, number>();
  for (const { minUnits, style } of effects) {
    if (minUnits === undefined || minUnits === null) {
      continue;
    }
    const needed = Math.max(1, minUnits);
    if (!styleByUnits.has(needed)) {
      styleByUnits.set(needed, style || 0);
    }
  }
  const units = [...styleByUnits.keys()].sort((a, b) => a - b);
  return { units, styles: units.map((needed) => styleByUnits.get(needed) as number) };
}
