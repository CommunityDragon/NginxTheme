// Messages between the palette (main thread) and the search worker.
//
// main -> worker   {t:"open", patch, base, peek}      load (or switch to) a patch; peek: read
//                                                      IndexedDB only, the network waits for a
//                                                      real open
//                  {t:"q", id, q, scope, limit}        run a query; any newer "q" cancels it
//                  {t:"retry"}                         reload after an error
// worker -> main   {t:"st", st: LoadStatus}            load progress / ready / error
//                  {t:"r", id, res, ms, scope, wait}   results (res.partial: more coming;
//                                                      res.settled: items final, total still
//                                                      counting; res.done: the list is complete,
//                                                      or the folder searched already is; wait:
//                                                      the folder hasn't downloaded yet)
import type { Result } from "../../lib/search/search-index.ts";

/** Where a load is: reading IndexedDB, downloading, ready, or failed. */
export type Phase = "idb" | "net" | "ready" | "error";
/** Why a load failed. */
export type LoadError = "offline" | "missing" | "failed";
/** The worker's load state, sent whole on every change. */
export interface LoadStatus {
  patch: string;
  phase: Phase;
  /** 0..1 download progress, -1 when the size is unknown */
  pct: number;
  /** files indexed so far */
  files: number;
  err?: LoadError;
  /** where the index came from: idb (persisted), net (built now), mem (built now, could not persist) */
  src?: "idb" | "net" | "mem";
  /** approximate bytes held by the index */
  bytes: number;
  /** ms since "open": IndexedDB read / cache ready / first byte / index complete / saved */
  ms: {
    read?: number;
    idb?: number;
    first?: number;
    full?: number;
    save?: number;
  };
}
/** Messages the palette sends the worker. */
export type ToWorker =
  | { t: "open"; patch: string; base: string; peek?: boolean }
  | { t: "q"; id: number; q: string; scope: string; limit: number }
  | { t: "retry" };
/** Messages the worker sends the palette. */
export type FromWorker =
  | { t: "st"; st: LoadStatus }
  | {
      t: "r";
      id: number;
      res: Result;
      ms: number;
      scope: boolean;
      wait?: boolean;
    };
