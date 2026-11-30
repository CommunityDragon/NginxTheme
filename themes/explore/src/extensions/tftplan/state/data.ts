// The planner's data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker
// (workers/tftplan/worker.ts), then cached in IndexedDB per patch + locale with its Last-Modified.
// A numbered patch never changes; latest / pbe are checked with a HEAD request.
import { idbGet, idbSet } from "../../../core/store";
import { patchOrLatest } from "../../../lib/game-data";
import { HttpError } from "../../../lib/localized";
import type { Msg, TD } from "../../../workers/tftplan/protocol";

const SIX_H = 6 * 36e5;

/** a trimmed file as IndexedDB keeps it */
export interface Cached {
  /** its Last-Modified ("" when the server sent none) */
  lm: string;
  /** when it was fetched (ms) */
  at: number;
  /** what the planner draws */
  d: TD;
}

const viaWorker = (u: string) =>
  new Promise<Cached>((res, rej) => {
    const w = new Worker(new URL("../../../workers/tftplan/worker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (e: MessageEvent<Msg>) => {
      w.terminate();
      const m = e.data;
      if ("err" in m) rej(new HttpError(u, m.err));
      else res({ lm: m.lm, at: Date.now(), d: m.d });
    };
    w.onerror = () => {
      w.terminate();
      rej(new HttpError(u, 0));
    };
    w.postMessage(u);
  });

/** cache first; refresh latest / pbe when Last-Modified moved (or after 6 h without one) */
export async function load(patch: string, u: string, show: (c: Cached) => void) {
  const k = `tft1:${patchOrLatest(patch)}:${u.split("/").pop()}`;
  const c = await idbGet<Cached>(k);
  if (c?.d?.u) {
    show(c);
    if (/^\d/.test(patch)) return;
    let stale = !c.lm && Date.now() - c.at > SIX_H;
    if (c.lm)
      stale = await fetch(u, { method: "HEAD" }).then(
        (r) => r.ok && (r.headers.get("last-modified") || c.lm) !== c.lm,
        () => false,
      );
    if (!stale) return;
  }
  const n = await viaWorker(u);
  idbSet(k, n);
  show(n);
}
