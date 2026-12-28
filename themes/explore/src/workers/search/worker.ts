// Search worker: download, index, persist and query a patch's file list off the main thread.
// Message shapes live in ./protocol.ts, the IndexedDB cache in ./cache.ts, the source URLs in
// ./source.ts; loading is ./load.ts, queries ./queries.ts, the state they share ./worker-state.ts.

import { openPatch } from "./load.ts";
import type { ToWorker } from "./protocol.ts";
import { runQuery } from "./queries.ts";
import { post, worker } from "./worker-state.ts";

type OpenMessage = Extract<ToWorker, { type: "open" }>;
type QueryMessage = Extract<ToWorker, { type: "query" }>;

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const message = e.data;
  if (message.type === "open") {
    onOpen(message);
  } else if (message.type === "retry") {
    onRetry();
  } else {
    onQuery(message);
  }
};

/** the palette opened on a patch: load it, or report the one already loading */
function onOpen(message: OpenMessage) {
  worker.base = message.base;
  const isNewPatch = message.patch !== worker.status.patch || worker.status.phase === "error";
  if (isNewPatch) {
    openPatch(message.patch, message.peek === true);
    return;
  }
  if (!message.peek && !worker.full) {
    // a peek read IndexedDB; now the palette is open, go to the network too
    worker.full = true;
    const resume = worker.parked;
    worker.parked = null;
    resume?.();
  }
  post({ type: "status", status: worker.status });
}

function onRetry() {
  if (worker.status.patch) {
    openPatch(worker.status.patch, false);
  }
}

/** a blank query stops the running one */
function onQuery(message: QueryMessage) {
  worker.query = message.text.trim() ? message : null;
  if (!worker.query) {
    worker.run = null;
  } else if (worker.index) {
    runQuery(worker.query);
  }
}
