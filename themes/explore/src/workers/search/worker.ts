// Search worker: download, index, persist and query files.exported.txt off the main thread.
// Message shapes live in ./protocol.ts, the IndexedDB cache in ./cache.ts, the source URLs in
// ./source.ts; loading is ./load.ts, queries ./queries.ts, the state they share ./worker-state.ts.

import { openPatch } from "./load.ts";
import type { ToWorker } from "./protocol.ts";
import { runQuery } from "./queries.ts";
import { post, worker } from "./worker-state.ts";

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const message = e.data;
  if (message.type === "open") {
    worker.base = message.base;
    if (message.patch !== worker.status.patch || worker.status.phase === "error")
      openPatch(message.patch, !!message.peek);
    else {
      if (!message.peek && !worker.full) {
        // a peek read IndexedDB; now the palette is open, go to the network too
        worker.full = true;
        const resume = worker.parked;
        worker.parked = null;
        resume?.();
      }
      post({ type: "status", status: worker.status });
    }
  } else if (message.type === "retry") {
    if (worker.status.patch) openPatch(worker.status.patch, false);
  } else {
    worker.query = message.text.trim() ? message : null;
    if (!worker.query) worker.run = null;
    else if (worker.index) runQuery(worker.query);
  }
};
