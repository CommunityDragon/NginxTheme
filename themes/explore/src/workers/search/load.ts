// Loading a patch: the persisted index from IndexedDB (./cache.ts) when there is one, else the
// list from the network, indexed while it streams in.
//
// openPatch() sets up, in order:
//   1. a new load generation (older loads see it and stop) and a reset load state;
//   2. the list version request (not for a peek, which must not touch the network);
//   3. the cached index, if any: ready at once, then warmed and revalidated in the background;
//   4. otherwise the download, which indexes as it streams and persists the result.
// A peek parks step 3's revalidation or step 4 in worker.parked until a real open.
import { fetchWatched } from "../../lib/fetch-watched.ts";
import { Index } from "../../lib/search/search-index.ts";
import { idbGet, idbPut, touch } from "./cache.ts";
import { runQuery } from "./queries.ts";
import { fetchListVersion, type ListVersion, listUrls } from "./source.ts";
import { now, setStatus, worker } from "./worker-state.ts";

/** name pieces one warm-up step decodes */
const WARM_STEP = 6;
/** how long warm-up waits while a query runs, in ms */
const WARM_BACKOFF = 20;
/** how often a live download reports its progress, in ms */
const PROGRESS_EVERY = 100;
/** how often a live download re-runs the open query on what has arrived, in ms (~3x a second) */
const RERUN_EVERY = 300;
/** the progress shown while streaming, until the index is complete */
const MAX_STREAMING_PROGRESS = 0.99;
/** the progress shown when the list size is unknown */
const UNKNOWN_PROGRESS = -1;
/** how long the finished index waits before it is persisted, in ms */
const PERSIST_DELAY = 50;
const HTTP_NOT_FOUND = 404;

/** one open of a patch: its generation (a newer open stops it) and its list version request */
interface Load {
  generation: number;
  patch: string;
  versionPromise: Promise<ListVersion>;
}

/** one download: the index it builds and whether queries run on it while it streams */
interface Download {
  load: Load;
  index: Index;
  isLive: boolean;
  /** the list's size in bytes once the version request answers, 0 while unknown */
  size: number;
}

type Cached = NonNullable<Awaited<ReturnType<typeof idbGet>>>;

/** Load (or switch to) a patch; `peek` reads IndexedDB only. */
export async function openPatch(patch: string, peek: boolean) {
  const generation = startLoad(patch, peek);
  const versionRequest = peek ? null : fetchListVersion(worker.base, patch);
  const cached = await idbGet(patch);
  const readMs = now() - worker.openedAt;
  if (generation !== worker.generation) {
    return;
  }

  // a peek requests the version only when its parked step runs
  const loadNow = (): Load => ({
    generation,
    patch,
    versionPromise: versionRequest ?? fetchListVersion(worker.base, patch),
  });

  if (cached) {
    showCached(cached, readMs);
    const revalidateNow = () => revalidate(loadNow(), cached.version);
    if (worker.full) {
      revalidateNow();
    } else {
      worker.parked = revalidateNow;
    }
    return;
  }

  const downloadNow = () => download(loadNow(), false);
  if (worker.full) {
    await downloadNow();
  } else {
    worker.parked = downloadNow;
  }
}

/** step 1: a new generation and a reset load state; returns the generation */
function startLoad(patch: string, peek: boolean): number {
  worker.generation += 1;
  worker.openedAt = now();
  worker.index = null;
  worker.run = null;
  worker.waitingQueryId = -1;
  worker.full = !peek;
  worker.parked = null;
  worker.status = { patch, phase: "idb", progress: 0, files: 0, bytes: 0, ms: {} };
  setStatus({});
  return worker.generation;
}

// ------------------------------------------------------------------ cached index

/** step 3: the cached index answers queries at once and warms up while nothing else runs */
function showCached(cached: Cached, readMs: number) {
  const index = Index.load(cached.meta, cached.buffer);
  worker.index = index;
  setTimeout(() => warm(index), 0);
  setStatus({
    phase: "ready",
    progress: 1,
    files: index.fileCount,
    bytes: index.bytes(),
    source: "idb",
    ms: { read: readMs, idb: now() - worker.openedAt },
  });
  if (worker.query) {
    runQuery(worker.query);
  }
}

/** decodes the remaining name pieces a step at a time (queries decode the ones they need) */
function warm(index: Index) {
  if (worker.index !== index) {
    return;
  }
  if (worker.run || !index.warm(WARM_STEP)) {
    setTimeout(() => warm(index), worker.run ? WARM_BACKOFF : 0);
  }
}

/** stale-while-revalidate: rebuilds in the background only if the list changed */
async function revalidate(load: Load, cachedVersion: string) {
  const latest = await load.versionPromise;
  if (load.generation !== worker.generation) {
    return;
  }
  const hasChanged =
    latest !== null && latest.version !== cachedVersion && latest.version !== "none";
  if (hasChanged) {
    download(load, true);
  } else {
    touch(load.patch, cachedVersion);
  }
}

// ------------------------------------------------------------------ network

/**
 * Step 4: download and index the list. Without a cache the partial index is live (queries run
 * on it); with one, it is built aside and swapped in when complete.
 */
async function download(load: Load, hasCache: boolean): Promise<void> {
  const stream: Download = { load, index: new Index(), isLive: !hasCache, size: 0 };
  load.versionPromise.then((version) => {
    stream.size = version?.size ?? 0;
  });

  if (stream.isLive) {
    worker.index = stream.index;
    setStatus({ phase: "net", progress: UNKNOWN_PROGRESS, files: 0, bytes: 0 });
  }

  const response = await requestList(stream, hasCache);
  if (response === null) {
    return;
  }
  const isComplete = await readList(stream, response.body);
  if (!isComplete) {
    return;
  }

  stream.index.finish();
  if (load.generation !== worker.generation) {
    return;
  }
  showDownloaded(stream.index);
  setTimeout(() => persist(load, stream.index, response.headerVersion), PERSIST_DELAY);
}

/** the list's body and header version, or null when the request failed or a newer load began */
async function requestList(
  stream: Download,
  hasCache: boolean,
): Promise<{ body: ReadableStream<Uint8Array>; headerVersion: string } | null> {
  let response: Response;
  try {
    response = await fetchFirst(
      listUrls(worker.base, stream.load.patch),
      hasCache ? "no-cache" : "default",
    );
  } catch {
    failDownload(stream, networkError());
    return null;
  }
  if (stream.load.generation !== worker.generation) {
    return null;
  }
  if (!response.ok || response.body === null) {
    failDownload(stream, response.status === HTTP_NOT_FOUND ? "missing" : "failed");
    return null;
  }
  return { body: response.body, headerVersion: headerVersion(response.headers) };
}

/** the first of the addresses that exists, or the last one's 404 */
async function fetchFirst([url, ...others]: string[], cache: RequestCache): Promise<Response> {
  const response = await fetchWatched(url, { cache });
  return response.status === HTTP_NOT_FOUND && others.length > 0
    ? fetchFirst(others, cache)
    : response;
}

/** the version the response's headers give, for a list without one of its own */
function headerVersion(headers: Headers): string {
  const lastModified = headers.get("last-modified") ?? "";
  const etag = (headers.get("etag") ?? "").replace(/^W\//, "");
  return `${lastModified}|${etag}`;
}

/** indexes the body as it streams in; false when it failed or a newer load began */
async function readList(stream: Download, body: ReadableStream<Uint8Array>): Promise<boolean> {
  const reader = body.getReader();
  let received = 0;
  let lastTick = 0;
  let lastRerun = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (stream.load.generation !== worker.generation) {
        reader.cancel().catch(() => {});
        return false;
      }
      if (done) {
        return true;
      }
      if (received === 0) {
        setStatus({ ms: { first: now() - worker.openedAt } });
      }
      stream.index.push(value);
      received += value.length;

      const time = now();
      const isTickDue = stream.isLive && time - lastTick > PROGRESS_EVERY;
      if (!isTickDue) {
        continue;
      }
      lastTick = time;
      setStatus({ progress: streamProgress(received, stream.size), files: stream.index.fileCount });
      const query = queryToRerun(time - lastRerun);
      if (query) {
        lastRerun = time;
        runQuery(query);
      }
    }
  } catch {
    failDownload(stream, networkError());
    return false;
  }
}

function streamProgress(received: number, size: number): number {
  if (size > 0) {
    return Math.min(received / size, MAX_STREAMING_PROGRESS);
  }
  return UNKNOWN_PROGRESS;
}

/**
 * The open query, if it should run again on what has arrived so far: at most every RERUN_EVERY
 * ms, on every tick while it waits for its folder, and not once its folder's results are final
 * (the folder is complete).
 */
function queryToRerun(sinceLastRerun: number) {
  const query = worker.query;
  if (query === null || worker.run !== null || query.id === worker.finalQueryId) {
    return null;
  }
  const isWaiting = worker.waitingQueryId === query.id;
  if (isWaiting || sinceLastRerun > RERUN_EVERY) {
    return query;
  }
  return null;
}

/** shows the error, if the download is the one the palette shows */
function failDownload(stream: Download, error: "offline" | "failed" | "missing") {
  if (stream.isLive && stream.load.generation === worker.generation) {
    setStatus({ phase: "error", error, files: stream.index.fileCount });
  }
}

function networkError() {
  return navigator.onLine === false ? "offline" : "failed";
}

/** the complete index replaces the partial (or cached) one */
function showDownloaded(index: Index) {
  worker.index = index;
  setStatus({
    phase: "ready",
    progress: 1,
    files: index.fileCount,
    bytes: index.bytes(),
    source: "net",
    error: undefined,
    ms: { full: now() - worker.openedAt },
  });
  if (worker.query) {
    runQuery(worker.query);
  }
}

/** stores the index in IndexedDB under the list's version (or the headers' when it has none) */
async function persist(load: Load, index: Index, fallbackVersion: string) {
  const saveStart = now();
  const latest = await load.versionPromise;
  const hasListVersion = latest !== null && latest.version !== "none";
  const version = hasListVersion ? latest.version : fallbackVersion;
  const stored = await idbPut(load.patch, version, index.save());
  if (load.generation === worker.generation) {
    setStatus({ source: stored ? "idb" : "mem", ms: { save: now() - saveStart } });
  }
}
