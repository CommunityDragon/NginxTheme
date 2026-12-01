// The worker's shared state, in one object: loading (./load.ts), queries (./queries.ts) and the
// message handler (./worker.ts) all reassign it, and an imported `let` can't be assigned.
import type { Index } from "../../lib/search/search-index.ts";
import type { Result, Snap } from "../../lib/search/types.ts";
import type { FromWorker, LoadStatus, ToWorker } from "./protocol.ts";

/** Send a message to the palette. */
export const post = (message: FromWorker) =>
  (self as unknown as { postMessage(message: FromWorker): void }).postMessage(message);

/** Milliseconds, for the timings in LoadStatus.ms and the query slices. */
export const now = () => performance.now();

/** A query message from the palette. */
export type Query = Extract<ToWorker, { type: "query" }>;

/** The query running, in slices (see step() in ./queries.ts). */
export interface Run {
  query: Query;
  steps: Generator<Snap | undefined, Result, void>;
  startedAt: number;
  shownAt: number;
  scope: boolean;
  /** the folder searched is all there (the rest of the list still downloading): results are
   *  final */
  folderComplete: boolean;
}

/** Everything the worker modules share. */
export interface WorkerState {
  base: string;
  index: Index | null;
  status: LoadStatus;
  /** load generation; a newer openPatch() abandons older loads */
  generation: number;
  openedAt: number;
  /** a real open (not a peek) asked for this patch */
  full: boolean;
  /** network step a peek put off */
  parked: (() => void) | null;
  /** the query the palette shows */
  query: Query | null;
  /** id of the query told its folder is still downloading */
  waitingQueryId: number;
  /** id of the query whose folder was complete: its results are final */
  finalQueryId: number;
  run: Run | null;
}

/** The one shared state object. */
export const worker: WorkerState = {
  base: "",
  index: null,
  status: { patch: "", phase: "net", progress: 0, files: 0, bytes: 0, ms: {} },
  generation: 0,
  openedAt: 0,
  full: false,
  parked: null,
  query: null,
  waitingQueryId: -1,
  finalQueryId: -1,
  run: null,
};

/** Merge changes into the load state and tell the palette. */
export const setStatus = (changes: Partial<LoadStatus>) => {
  const current = worker.status;
  worker.status = { ...current, ...changes, ms: { ...current.ms, ...changes.ms } };
  post({ type: "status", status: worker.status });
};
