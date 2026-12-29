// Messages between the TFT planner (extensions/tftplan/state/data.ts) and its worker: the worker
// gets the JSON's URLs and posts back the trimmed data (with its Last-Modified) or an error.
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

/** what the planner draws. Kept in IndexedDB as is (data.ts), so its keys stay short */
export interface PlannerData {
  /** the newest set's number */
  set: string;
  /** its units, by cost then name */
  u: Unit[];
  /** its traits that have breakpoints */
  t: Traits;
}

/** what the worker reads: the set's data, and where the version has them the finished champions, with
 *  their prices and their numbers in the game's team codes */
export interface WorkerRequest {
  url: string;
  finishedUrl: string | null;
}

/** the worker's reply: the data and its Last-Modified, or the HTTP status that failed (0: no
 *  response, -1: unreadable JSON) */
export type WorkerReply = { lastModified: string; data: PlannerData } | { errorStatus: number };
