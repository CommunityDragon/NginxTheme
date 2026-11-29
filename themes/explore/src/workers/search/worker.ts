// Search worker: download, index, persist and query files.exported.txt off the main thread.
// Message shapes live in ./protocol.ts, the IndexedDB cache in ./cache.ts, the source URLs in
// ./source.ts; loading is ./load.ts, queries ./queries.ts, the state they share ./state.ts.

import { open } from "./load.ts";
import type { In } from "./protocol.ts";
import { start } from "./queries.ts";
import { post, worker } from "./state.ts";

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  if (m.t === "open") {
    worker.base = m.base;
    if (m.patch !== worker.st.patch || worker.st.phase === "error") open(m.patch, !!m.peek);
    else {
      if (!m.peek && !worker.full) {
        // a peek read IndexedDB; now the palette is open, go to the network too
        worker.full = true;
        const p = worker.parked;
        worker.parked = null;
        p?.();
      }
      post({ t: "st", st: worker.st });
    }
  } else if (m.t === "retry") {
    if (worker.st.patch) open(worker.st.patch, false);
  } else {
    worker.q = m.q.trim() ? m : null;
    if (!worker.q) worker.run = null;
    else if (worker.idx) start(worker.q);
  }
};
