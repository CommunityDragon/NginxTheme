// The link to the search worker. One worker per page, shared by every palette open.
import type { FromWorker, LoadStatus, ToWorker } from "../../../workers/search/protocol";

let worker: Worker | null = null;
let lastStatus: LoadStatus | null = null;
const listeners = new Set<(message: FromWorker) => void>();

/** listen to the worker; returns the way to stop */
export function listen(listener: (message: FromWorker) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** a message to the worker (dropped before connect() started it) */
export const send = (message: ToWorker) => worker?.postMessage(message);
/** the worker's last status, if it was about this patch (so the palette opens knowing it) */
export const statusOf = (patch: string) => (lastStatus?.patch === patch ? lastStatus : null);

/** starts the worker (once) and opens the patch's list in it. `peek`: read the saved list into
 *  memory only (no network); the palette's own open does the rest */
export function connect(patch: string, peek = false) {
  if (!worker) {
    worker = new Worker(new URL("../../../workers/search/worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === "status") {
        lastStatus = e.data.status;
      }
      for (const listener of listeners) {
        listener(e.data);
      }
    };
  }
  send({ type: "open", patch, base: location.origin, peek });
}

/** stops the worker (search turned off): the file list it holds goes with it */
export function disconnect() {
  worker?.terminate();
  worker = null;
  lastStatus = null;
}

/** Get search ready before it opens (the phone menu, a hover or press on a search button): the
 *  worker starts and reads the saved list, so the first key finds it in memory. Same route as
 *  mountSearch. */
export function warmSearch(route: { patch?: string; home?: string }): void {
  const patch = route.patch || route.home || "";
  if (patch) {
    connect(patch, true);
  }
}
