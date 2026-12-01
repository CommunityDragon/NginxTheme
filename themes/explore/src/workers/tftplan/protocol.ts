// Messages between the TFT planner (extensions/tftplan/state/data.ts) and its worker: the worker
// gets the JSON's URL and posts back the trimmed data (with its Last-Modified) or an error.
/** a unit: its team key (apiName without the set prefix), name, cost in gold, traits, icon */
export type Unit = [key: string, name: string, cost: number, traits: string[], icon: string];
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

/** the worker's reply: the data and its Last-Modified, or the HTTP status that failed (0: no
 *  response, -1: unreadable JSON) */
export type WorkerReply = { lastModified: string; data: PlannerData } | { errorStatus: number };
