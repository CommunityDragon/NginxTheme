// The link to the search worker. One worker per page, shared by every palette open.
import type { FromWorker, LoadStatus, ToWorker } from "../../../workers/search/protocol";

let worker: Worker | null = null;
let lastSt: LoadStatus | null = null;
const subs = new Set<(m: FromWorker) => void>();

/** listen to the worker; returns the way to stop */
export function listen(f: (m: FromWorker) => void): () => void {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
export const send = (m: ToWorker) => worker?.postMessage(m);
/** the worker's last status, if it was about this patch (so the palette opens knowing it) */
export const stateOf = (patch: string) => (lastSt?.patch === patch ? lastSt : null);

/** peek: read the saved list into memory only (no network); the palette's own open does the rest */
export function connect(patch: string, peek = false) {
  if (!worker) {
    worker = new Worker(new URL("../../../workers/search/worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === "status") lastSt = e.data.status;
      for (const f of subs) f(e.data);
    };
  }
  send({ type: "open", patch, base: location.origin, peek });
}

/** Get search ready before it opens (the phone menu, a hover or press on a search button): the
 *  worker starts and reads the saved list, so the first key finds it in memory. Same route as
 *  mountSearch. */
export function warmSearch(o: { patch?: string; home?: string }): void {
  const patch = o.patch || o.home || "";
  if (patch) connect(patch, true);
}
