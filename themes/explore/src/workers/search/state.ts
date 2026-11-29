// The worker's shared state, in one object: loading (./load.ts), queries (./queries.ts) and the
// message handler (./worker.ts) all reassign it, and an imported `let` can't be assigned.
import type { Index, Result, Snap } from "../../lib/search/search-index.ts";
import type { In, Out, State } from "./protocol.ts";

export const post = (m: Out) => (self as unknown as { postMessage(m: Out): void }).postMessage(m);
export const now = () => performance.now();

export type Query = Extract<In, { t: "q" }>;

/** the query running, in slices (see step() in ./queries.ts) */
export interface Run {
  q: Query;
  it: Generator<Snap | undefined, Result, void>;
  t: number;
  shown: number;
  scope: boolean;
  /** the folder searched is all there (the rest of the list still downloading): results are final */
  all: boolean;
}

export interface WorkerState {
  base: string;
  idx: Index | null;
  st: State;
  /** load generation; a newer open() abandons older loads */
  gen: number;
  t0: number;
  /** a real open (not a peek) asked for this patch */
  full: boolean;
  /** network step a peek put off */
  parked: (() => void) | null;
  /** the query the palette shows */
  q: Query | null;
  /** id of the query told its folder is still downloading */
  pend: number;
  /** id of the query whose folder was complete: its results are final */
  over: number;
  run: Run | null;
}

export const worker: WorkerState = {
  base: "",
  idx: null,
  st: { patch: "", phase: "net", pct: 0, files: 0, bytes: 0, ms: {} },
  gen: 0,
  t0: 0,
  full: false,
  parked: null,
  q: null,
  pend: -1,
  over: -1,
  run: null,
};

/** merge p into the load state and tell the palette */
export const state = (p: Partial<State>) => {
  const st = worker.st;
  worker.st = { ...st, ...p, ms: { ...st.ms, ...p.ms } };
  post({ t: "st", st: worker.st });
};
