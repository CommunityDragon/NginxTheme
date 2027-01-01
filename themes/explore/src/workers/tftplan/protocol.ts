// Messages between the TFT planner (extensions/tftplan/state/data.ts) and its worker: the worker
// gets where the files are and posts back the trimmed data (with its Last-Modified) or an error.
/** a unit: its team key (apiName without the set prefix), name, cost (its place in the shop's odds),
 *  traits, icon, its number in the game's team codes, and its price in gold when it is not its cost */
export type Unit = [
  key: string,
  name: string,
  cost: number,
  traits: string[],
  icon: string,
  code?: number,
  price?: number,
];

/** trait name -> [icon, breakpoints (minUnits), style per breakpoint] */
export type Traits = Record<string, [string, number[], number[]]>;

/** the traits that other units get in each match, by their team key: the trait's name and the groups of
 *  units the game picks one from */
export type Groups = Record<string, [name: string, groups: string[][]]>;

/** what the planner draws. Kept in IndexedDB as is (data.ts), so its keys stay short */
export interface PlannerData {
  /** the set's number */
  set: string;
  /** its units, by cost then name */
  u: Unit[];
  /** its traits that have breakpoints */
  t: Traits;
  groups: Groups;
}

/** what the worker reads: the set's data, and the folder of the version's finished files, which say what
 *  its champions are, their prices and their numbers in the game's team codes. Not every version has them */
export interface WorkerRequest {
  url: string;
  finishedFolder: string;
}

/** the worker's reply: the data and its Last-Modified, or the HTTP status that failed (0: no
 *  response, -1: unreadable JSON) */
export type WorkerReply = { lastModified: string; data: PlannerData } | { errorStatus: number };
