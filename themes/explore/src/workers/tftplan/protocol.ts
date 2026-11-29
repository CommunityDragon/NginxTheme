// Messages between the TFT planner (extensions/tftplan/state/data.ts) and its worker: the worker
// gets the JSON's URL and posts back the trimmed data (with its Last-Modified) or an error.
export type Unit = [key: string, name: string, cost: number, traits: string[], icon: string];
/** trait name -> [icon, breakpoints (minUnits), style per breakpoint] */
export type Traits = Record<string, [string, number[], number[]]>;
export interface TD {
  set: string;
  u: Unit[];
  t: Traits;
}
export type Msg = { lm: string; d: TD } | { err: number };
