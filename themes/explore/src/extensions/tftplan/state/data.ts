// The planner's data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker
// (workers/tftplan/worker.ts), then cached in IndexedDB per patch + locale with its Last-Modified.
// A numbered patch never changes; latest / pbe are checked with a HEAD request.

import { patchOrLatest } from "../../../lib/game-data";
import { HttpError } from "../../../lib/http-error";
import { idbGet, idbSet } from "../../../lib/store";
import type { PlannerData, WorkerReply, WorkerRequest } from "../../../workers/tftplan/protocol";

/** how long latest / pbe data without a Last-Modified is trusted */
const SIX_HOURS = 6 * 36e5;

/** a trimmed file as IndexedDB keeps it (persisted: its keys stay short) */
export interface Cached {
  /** its Last-Modified ("" when the server sent none) */
  lm: string;
  /** when it was fetched (ms) */
  at: number;
  /** what the planner draws */
  d: PlannerData;
}

// fetches and trims the file in a one-off worker, off the main thread
const viaWorker = (request: WorkerRequest) =>
  new Promise<Cached>((resolve, reject) => {
    const worker = new Worker(new URL("../../../workers/tftplan/worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<WorkerReply>) => {
      worker.terminate();
      const reply = e.data;
      if ("errorStatus" in reply) {
        reject(new HttpError(request.url, reply.errorStatus));
      } else {
        resolve({ lm: reply.lastModified, at: Date.now(), d: reply.data });
      }
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new HttpError(request.url, 0));
    };
    worker.postMessage(request);
  });

/** the finished champions, with their prices and their numbers in the game's team codes: only TFT's own
 *  client has these */
function finishedUrl(patch: string) {
  const root = patchOrLatest(patch);
  if (root.startsWith("tft/")) {
    return `/${root}/cdragon/champions/en_us.json`;
  }
  return /^lol\/(latest|pbe)$/.test(root) ? `/${root}/cdragon/tft/champions/en_us.json` : null;
}

/** cache first; refresh latest / pbe when Last-Modified moved (or after 6 h without one) */
export async function loadPlannerData(patch: string, url: string, show: (cached: Cached) => void) {
  const cacheKey = `tft3:${patchOrLatest(patch)}:${url.split("/").pop()}`;
  const cached = await idbGet<Cached>(cacheKey);
  if (cached?.d?.u) {
    show(cached);
    if (/^\d/.test(patch)) {
      return;
    }
    let stale = !cached.lm && Date.now() - cached.at > SIX_HOURS;
    if (cached.lm) {
      stale = await fetch(url, { method: "HEAD" }).then(
        (response) =>
          response.ok && (response.headers.get("last-modified") || cached.lm) !== cached.lm,
        () => false,
      );
    }
    if (!stale) {
      return;
    }
  }

  const fresh = await viaWorker({ url, finishedUrl: finishedUrl(patch) });
  idbSet(cacheKey, fresh);
  show(fresh);
}
