// Loading a patch: the persisted index from IndexedDB (./cache.ts) when there is one, else the
// list from the network, indexed while it streams in.
import { Index } from "../../lib/search/search-index.ts";
import { idbGet, idbPut, touch } from "./cache.ts";
import { start } from "./queries.ts";
import { listUrl, type Val, validator } from "./source.ts";
import { now, state, worker } from "./state.ts";

// ------------------------------------------------------------------ network
async function download(
  g: number,
  patch: string,
  val: Promise<Val>,
  hasCache: boolean,
): Promise<void> {
  const fresh = new Index();
  const live = !hasCache; // with a cached index, build in the background and swap at the end
  let size = 0;
  val.then((m) => (size = m?.size ?? 0));
  if (live) {
    worker.idx = fresh;
    state({ phase: "net", pct: -1, files: 0, bytes: 0 });
  }
  let res: Response;
  try {
    res = await fetch(listUrl(worker.base, patch), {
      cache: hasCache ? "no-cache" : "default",
    });
  } catch {
    if (g === worker.gen && live)
      state({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
      });
    return;
  }
  if (g !== worker.gen) return;
  if (!res.ok || !res.body) {
    if (live) state({ phase: "error", err: res.status === 404 ? "missing" : "failed" });
    return;
  }
  const hv = `${res.headers.get("last-modified") ?? ""}|${(res.headers.get("etag") ?? "").replace(/^W\//, "")}`;
  const rd = res.body.getReader();
  let got = 0;
  let tick = 0;
  let rerun = 0;
  try {
    for (;;) {
      const { done, value } = await rd.read();
      if (g !== worker.gen) {
        rd.cancel().catch(() => {});
        return;
      }
      if (done) break;
      if (!got) state({ ms: { first: now() - worker.t0 } });
      fresh.push(value);
      got += value.length;
      const tn = now();
      if (live && tn - tick > 100) {
        tick = tn;
        state({ pct: size ? Math.min(got / size, 0.99) : -1, files: fresh.n });
        // re-run the open query on what has arrived so far, at most ~3x a second; a query
        // waiting for its folder checks on every tick
        // (not once its folder's results are final: the folder is complete)
        const q = worker.q;
        if (
          q &&
          !worker.run &&
          q.id !== worker.over &&
          (worker.pend === q.id || tn - rerun > 300)
        ) {
          rerun = tn;
          start(q);
        }
      }
    }
  } catch {
    if (g === worker.gen && live)
      state({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
        files: fresh.n,
      });
    return;
  }
  fresh.finish();
  if (g !== worker.gen) return;
  worker.idx = fresh;
  state({
    phase: "ready",
    pct: 1,
    files: fresh.n,
    bytes: fresh.bytes(),
    src: "net",
    err: undefined,
    ms: { full: now() - worker.t0 },
  });
  if (worker.q) start(worker.q);
  // persist off the critical path
  setTimeout(async () => {
    const ts = now();
    const m = await val;
    const ok = await idbPut(patch, m && m.v !== "none" ? m.v : hv, fresh.save());
    if (g === worker.gen) state({ src: ok ? "idb" : "mem", ms: { save: now() - ts } });
  }, 50);
}

export async function open(patch: string, peek: boolean) {
  const g = ++worker.gen;
  worker.t0 = now();
  worker.idx = null;
  worker.run = null;
  worker.pend = -1;
  worker.full = !peek;
  worker.parked = null;
  worker.st = { patch, phase: "idb", pct: 0, files: 0, bytes: 0, ms: {} };
  state({});
  let val = peek ? null : validator(worker.base, patch);
  const rec = await idbGet(patch);
  const read = now() - worker.t0;
  if (g !== worker.gen) return;
  if (rec) {
    const x = Index.load(rec.meta, rec.buf);
    worker.idx = x;
    // decode the remaining name pieces while nothing else runs (queries decode on demand)
    const warm = () => {
      if (worker.idx !== x) return;
      if (worker.run || !x.warm(6)) setTimeout(warm, worker.run ? 20 : 0);
    };
    setTimeout(warm, 0);
    state({
      phase: "ready",
      pct: 1,
      files: x.n,
      bytes: x.bytes(),
      src: "idb",
      ms: { read, idb: now() - worker.t0 },
    });
    if (worker.q) start(worker.q);
    // stale-while-revalidate: rebuild in the background only if the list changed
    const check = async () => {
      val ??= validator(worker.base, patch);
      const v = val;
      const nv = await v;
      if (g !== worker.gen) return;
      if (nv && nv.v !== rec.v && nv.v !== "none") download(g, patch, v, true);
      else touch(patch, rec.v);
    };
    if (worker.full) check();
    else worker.parked = check;
    return;
  }
  const net = () => download(g, patch, val ?? validator(worker.base, patch), false);
  if (worker.full) await net();
  else worker.parked = net;
}
