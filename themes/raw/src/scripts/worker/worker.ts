// The search worker. It owns the search indexes, so building and querying them never blocks the
// page. The search dialog (search/worker-client.ts) starts it and talks to it with the
// messages in protocol.ts: 'load' and 'query' in, 'progress', 'status' and 'result'
// out.
//
// Where a patch's index comes from, fastest first: memory, then IndexedDB (instant), then a
// download of /<patch>/cdragon/files.all.txt, built while it streams in (about 1-5 s). A
// stored index is served at once; at most once an hour a HEAD request then compares the ETag, and
// the index is downloaded and rebuilt in the background if the patch has changed.

import type { FromWorker, ToWorker } from "./protocol.ts";
import { builder } from "./search-index/build.ts";
import { FORMAT } from "./search-index/format.ts";
import { open } from "./search-index/open.ts";
import { pathQuery } from "./search-index/path-query.ts";
import type { Built, Index, PathQueryResult, QueryResult } from "./search-index/types.ts";
import { readMeta, readStored, withStore } from "./store.ts";

const HOUR_MS = 60 * 60 * 1000;
const STORED_PATCH_LIMIT = 3; // how many patches' indexes are kept in IndexedDB
const MEMORY_PATCH_LIMIT = 2; // how many are kept in memory
// every file of the patch: raw answers with the exporter's own list for patches without other files
const indexUrl = (patch: string) => `/${patch}/cdragon/files.all.txt`;

const postToPage = (message: FromWorker) => postMessage(message);
/** patch -> its open index, in the order they were loaded (oldest first) */
const loadedIndexes = new Map<string, Index>();
/** patch -> the load in progress, so concurrent requests share one */
const pendingLoads = new Map<string, Promise<Index>>();
/** patch -> why its load failed, so typing more doesn't refetch a 404 on every key */
const loadErrors = new Map<string, string>();

/**
 * Stores `stored` as `patch`'s index, made from a list with ETag `etag`. Keeps this patch and the
 * most recently used others, STORED_PATCH_LIMIT in all, and deletes the rest.
 */
async function saveIndex(patch: string, stored: Built, etag: string) {
  const meta = await readMeta();
  meta[patch] = { v: FORMAT, etag, checked: Date.now(), used: Date.now() };
  const evicted = Object.keys(meta)
    .filter((other) => other !== patch)
    .sort((left, right) => meta[right].used - meta[left].used)
    .slice(STORED_PATCH_LIMIT - 1);
  for (let tries = 0; tries < 2; tries++) {
    try {
      for (const other of evicted) {
        delete meta[other];
      }
      await withStore("readwrite", (store): undefined => {
        for (const other of evicted) {
          store.delete(`d:${other}`);
        }
        store.put(stored, `d:${patch}`);
        store.put(meta, "m");
      });
      return;
    } catch {
      // Most likely the quota: drop every other patch and try once more.
      evicted.push(...Object.keys(meta).filter((other) => other !== patch));
    }
  }
}

/** Downloads `patch`'s file list and builds its index while it streams in, reporting progress. */
async function downloadIndex(patch: string) {
  const response = await fetch(indexUrl(patch), { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "No search index for this patch"
        : `Index download failed (${response.status})`,
    );
  }
  const etag = response.headers.get("etag") || response.headers.get("last-modified") || "";

  // The body is compressed in transit, so Content-Length is not the size that arrives. nginx's
  // weak ETag is "<mtime hex>-<size hex>", which carries the real size; failing that,
  // Content-Length is used when the body is not compressed, else the size is unknown (0).
  const sizeFromEtag = parseInt(/-([0-9a-f]+)"$/.exec(etag)?.[1] as string, 16);
  const contentEncoding = response.headers.get("content-encoding");
  const isCompressed = contentEncoding !== null && contentEncoding !== "";
  const contentLength = Number(response.headers.get("content-length")); // Number(null) is 0
  const uncompressedLength = isCompressed ? 0 : contentLength;
  const totalBytes = sizeFromEtag || uncompressedLength || 0;

  const indexBuilder = builder();
  const reader = response.body!.getReader();
  let receivedBytes = 0;
  let lastReport = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    indexBuilder.push(value);
    receivedBytes += value.length;
    // Report progress at most every 80 ms, not for every chunk.
    const now = performance.now();
    if (now - lastReport > 80) {
      lastReport = now;
      postToPage({ type: "progress", patch, receivedBytes, totalBytes });
    }
  }
  postToPage({ type: "status", patch, status: "build" });
  const stored = indexBuilder.finish();
  return { stored, etag };
}

/**
 * Makes `index` the one in memory for `patch`, as the newest, drops the oldest beyond
 * MEMORY_PATCH_LIMIT, tells the page the patch is ready and runs a waiting query.
 */
function keepLoaded(patch: string, index: Index) {
  // Deleting first moves the patch to the end of the Map's order, the newest place.
  loadedIndexes.delete(patch);
  loadedIndexes.set(patch, index);
  while (loadedIndexes.size > MEMORY_PATCH_LIMIT) {
    loadedIndexes.delete(loadedIndexes.keys().next().value!);
  }
  postToPage({ type: "status", patch, status: "ready" });
  runNextQuery();
}

/**
 * Checks with a HEAD request whether `patch`'s file list still has ETag `etag`; if it changed,
 * downloads and rebuilds the index and swaps it in, else notes the check time. Errors are
 * ignored: the stored index stays in use.
 */
async function refreshIfChanged(patch: string, etag: string) {
  try {
    const response = await fetch(indexUrl(patch), { method: "HEAD", cache: "no-cache" });
    const currentEtag = response.headers.get("etag") || response.headers.get("last-modified") || "";
    if (response.ok && currentEtag && currentEtag !== etag) {
      const downloaded = await downloadIndex(patch);
      keepLoaded(patch, open(downloaded.stored));
      await saveIndex(patch, downloaded.stored, downloaded.etag);
    } else {
      const meta = await readMeta();
      if (meta[patch]) {
        meta[patch].checked = Date.now();
      }
      await withStore("readwrite", (store) => store.put(meta, "m"));
    }
  } catch {}
}

/**
 * `patch`'s index: from memory, from IndexedDB or downloaded, in that order of preference. A
 * failure is remembered in loadErrors and reported to the page as an 'error' state.
 */
function loadIndex(patch: string) {
  if (loadedIndexes.has(patch)) {
    return Promise.resolve(loadedIndexes.get(patch));
  }
  if (pendingLoads.has(patch)) {
    return pendingLoads.get(patch);
  }

  const loading = (async () => {
    const meta = await readMeta();
    const entry = meta[patch];
    // An index stored with another FORMAT is ignored, and so downloaded and rebuilt.
    const stored = entry?.v === FORMAT ? await readStored(`d:${patch}`) : undefined;
    if (stored) {
      const index = open(stored);
      keepLoaded(patch, index);
      entry.used = Date.now();
      withStore("readwrite", (store) => store.put(meta, "m")).catch(() => {});
      if (Date.now() - entry.checked > HOUR_MS) {
        refreshIfChanged(patch, entry.etag);
      }
      return index;
    }

    const downloaded = await downloadIndex(patch);
    const index = open(downloaded.stored);
    keepLoaded(patch, index);
    await saveIndex(patch, downloaded.stored, downloaded.etag).catch(() => {});
    return index;
  })();
  pendingLoads.set(patch, loading);

  loading
    .catch((error) => {
      const message = error.message || String(error);
      loadErrors.set(patch, message);
      postToPage({ type: "status", patch, status: "error", error: message });
      // A query waiting for this patch gets the error as its answer.
      if (nextQuery?.patch === patch) {
        runNextQuery();
      }
    })
    .finally(() => pendingLoads.delete(patch));
  return loading;
}

// Only the newest query matters: queries that arrive while one waits just replace `nextQuery`,
// and the replaced ones are never computed.
let nextQuery: Extract<ToWorker, { type: "query" }> | null = null;
let runScheduled = false;

/**
 * Answers the waiting query, if its patch's index is loaded or failed to load; otherwise starts the
 * load, and keepLoaded() or the load's failure calls this again.
 */
function runNextQuery() {
  runScheduled = false;
  const pending = nextQuery;
  if (!pending) {
    return;
  }

  const index = loadedIndexes.get(pending.patch);
  const loadError = loadErrors.get(pending.patch);
  if (!index && !loadError) {
    return void loadIndex(pending.patch);
  }

  nextQuery = null;
  let result: QueryResult | PathQueryResult;
  try {
    if (loadError) {
      throw new Error(loadError);
    }
    result = pathQuery(index!, pending.query, pending.scope, pending.limit, pending.regex);
  } catch (error) {
    result = { total: 0, paths: [], durationMs: 0, error: (error as Error).message };
  }

  // One string clones far faster than hundreds of thousands of small ones.
  postToPage({
    type: "result",
    id: pending.id,
    ...result,
    paths: result.paths.join("\n"),
    pathCount: result.paths.length,
  });
}

// The queries are run from a timer rather than straight from the message, so that a burst of
// messages (one per key typed) collapses into a run of the newest one.
// biome-ignore lint/suspicious/noGlobalAssign: the worker's message handler
onmessage = ({ data: message }: MessageEvent<ToWorker>) => {
  if (message.type === "load") {
    loadIndex(message.patch);
  } else if (message.type === "query") {
    nextQuery = message;
    if (!runScheduled) {
      runScheduled = true;
      setTimeout(runNextQuery);
    }
  }
};
