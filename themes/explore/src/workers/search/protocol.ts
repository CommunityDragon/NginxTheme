// Messages between the palette (main thread) and the search worker.
//
// main -> worker   {type:"open", patch, base, peek}    load (or switch to) a patch; peek: read
//                                                      IndexedDB only, the network waits for a
//                                                      real open
//                  {type:"query", id, text, scope,     run a query; any newer "query" cancels it
//                   limit}
//                  {type:"retry"}                      reload after an error
// worker -> main   {type:"status", status}             load progress / ready / error (LoadStatus)
//                  {type:"result", id, result, ms,     results (result.partial: more coming;
//                   scope, wait}                       result.settled: items final, total still
//                                                      counting; result.done: the list is
//                                                      complete, or the folder searched already
//                                                      is; wait: the folder hasn't downloaded yet)
// In memory only: change both ends together, and src/lib/search/bench/browser.mjs, which speaks
// it untyped.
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
  progress: number;
  /** files indexed so far */
  files: number;
  error?: LoadError;
  /** where the index came from: idb (persisted), net (built now), mem (built now, could not
   *  persist) */
  source?: "idb" | "net" | "mem";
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
  | { type: "open"; patch: string; base: string; peek?: boolean }
  | { type: "query"; id: number; text: string; scope: string; limit: number }
  | { type: "retry" };

/** Messages the worker sends the palette. */
export type FromWorker =
  | { type: "status"; status: LoadStatus }
  | {
      type: "result";
      id: number;
      result: Result;
      ms: number;
      scope: boolean;
      wait?: boolean;
    };
