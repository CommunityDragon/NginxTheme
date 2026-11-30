// Loading a patch: the persisted index from IndexedDB (./cache.ts) when there is one, else the
// list from the network, indexed while it streams in.
//
// openPatch() sets up, in order:
//   1. a new load generation (older loads see it and stop) and a reset load state;
//   2. the list version request (not for a peek, which must not touch the network);
//   3. the cached index, if any: ready at once, then warmed and revalidated in the background;
//   4. otherwise the download, which indexes as it streams and persists the result.
// A peek parks step 3's revalidation or step 4 in worker.parked until a real open.
import { Index } from "../../lib/search/search-index.ts";
import { idbGet, idbPut, touch } from "./cache.ts";
import { runQuery } from "./queries.ts";
import { fetchListVersion, type ListVersion, listUrl } from "./source.ts";
import { now, setStatus, worker } from "./worker-state.ts";

// ------------------------------------------------------------------ network
/**
 * Download and index the list. Without a cache the partial index is live (queries run on it);
 * with one, it is built aside and swapped in when complete.
 */
async function download(
  generation: number,
  patch: string,
  versionPromise: Promise<ListVersion>,
  hasCache: boolean,
): Promise<void> {
  const fresh = new Index();
  const live = !hasCache; // with a cached index, build in the background and swap at the end
  let size = 0;
  versionPromise.then((version) => (size = version?.size ?? 0));
  if (live) {
    worker.idx = fresh;
    setStatus({ phase: "net", pct: -1, files: 0, bytes: 0 });
  }
  let response: Response;
  try {
    response = await fetch(listUrl(worker.base, patch), {
      cache: hasCache ? "no-cache" : "default",
    });
  } catch {
    if (generation === worker.gen && live)
      setStatus({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
      });
    return;
  }
  if (generation !== worker.gen) return;
  if (!response.ok || !response.body) {
    if (live) setStatus({ phase: "error", err: response.status === 404 ? "missing" : "failed" });
    return;
  }
  const headerVersion = `${response.headers.get("last-modified") ?? ""}|${(response.headers.get("etag") ?? "").replace(/^W\//, "")}`;
  const reader = response.body.getReader();
  let received = 0;
  let lastTick = 0;
  let lastRerun = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (generation !== worker.gen) {
        reader.cancel().catch(() => {});
        return;
      }
      if (done) break;
      if (!received) setStatus({ ms: { first: now() - worker.t0 } });
      fresh.push(value);
      received += value.length;
      const time = now();
      if (live && time - lastTick > 100) {
        lastTick = time;
        setStatus({ pct: size ? Math.min(received / size, 0.99) : -1, files: fresh.n });
        // re-run the open query on what has arrived so far, at most ~3x a second; a query
        // waiting for its folder checks on every tick
        // (not once its folder's results are final: the folder is complete)
        const query = worker.q;
        if (
          query &&
          !worker.run &&
          query.id !== worker.over &&
          (worker.pend === query.id || time - lastRerun > 300)
        ) {
          lastRerun = time;
          runQuery(query);
        }
      }
    }
  } catch {
    if (generation === worker.gen && live)
      setStatus({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
        files: fresh.n,
      });
    return;
  }
  fresh.finish();
  if (generation !== worker.gen) return;
  worker.idx = fresh;
  setStatus({
    phase: "ready",
    pct: 1,
    files: fresh.n,
    bytes: fresh.bytes(),
    src: "net",
    err: undefined,
    ms: { full: now() - worker.t0 },
  });
  if (worker.q) runQuery(worker.q);
  // persist off the critical path
  setTimeout(async () => {
    const saveStart = now();
    const version = await versionPromise;
    const stored = await idbPut(
      patch,
      version && version.v !== "none" ? version.v : headerVersion,
      fresh.save(),
    );
    if (generation === worker.gen)
      setStatus({ src: stored ? "idb" : "mem", ms: { save: now() - saveStart } });
  }, 50);
}

/** Load (or switch to) a patch; `peek` reads IndexedDB only. */
export async function openPatch(patch: string, peek: boolean) {
  const generation = ++worker.gen;
  worker.t0 = now();
  worker.idx = null;
  worker.run = null;
  worker.pend = -1;
  worker.full = !peek;
  worker.parked = null;
  worker.st = { patch, phase: "idb", pct: 0, files: 0, bytes: 0, ms: {} };
  setStatus({});
  let versionPromise = peek ? null : fetchListVersion(worker.base, patch);
  const cached = await idbGet(patch);
  const readMs = now() - worker.t0;
  if (generation !== worker.gen) return;
  if (cached) {
    const index = Index.load(cached.meta, cached.buf);
    worker.idx = index;
    // decode the remaining name pieces while nothing else runs (queries decode on demand)
    const warm = () => {
      if (worker.idx !== index) return;
      if (worker.run || !index.warm(6)) setTimeout(warm, worker.run ? 20 : 0);
    };
    setTimeout(warm, 0);
    setStatus({
      phase: "ready",
      pct: 1,
      files: index.n,
      bytes: index.bytes(),
      src: "idb",
      ms: { read: readMs, idb: now() - worker.t0 },
    });
    if (worker.q) runQuery(worker.q);
    // stale-while-revalidate: rebuild in the background only if the list changed
    const revalidate = async () => {
      versionPromise ??= fetchListVersion(worker.base, patch);
      const pending = versionPromise;
      const latest = await pending;
      if (generation !== worker.gen) return;
      if (latest && latest.v !== cached.v && latest.v !== "none")
        download(generation, patch, pending, true);
      else touch(patch, cached.v);
    };
    if (worker.full) revalidate();
    else worker.parked = revalidate;
    return;
  }
  const fetchList = () =>
    download(generation, patch, versionPromise ?? fetchListVersion(worker.base, patch), false);
  if (worker.full) await fetchList();
  else worker.parked = fetchList;
}
