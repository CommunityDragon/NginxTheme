// Queries: one runs at a time, in slices of ~8 ms; a newer query replaces it between slices.
// Each slice is a MessageChannel message, which yields to incoming messages (unlike a loop) and
// is not clamped like setTimeout.
import type { Result } from "../../lib/search/search-index.ts";
import { now, post, type Query, worker } from "./worker-state.ts";

const channel = new MessageChannel();
channel.port1.onmessage = () => step();

/**
 * Start (or replace) the running query. A scope folder not seen yet while the list still
 * downloads answers `wait`; one missing from a complete list searches the whole patch.
 */
export function runQuery(query: Query) {
  const index = worker.index;
  if (!index) return;
  let scopeDir = 0;
  let scope = true;
  if (query.scope) {
    scopeDir = index.findDir(query.scope);
    if (scopeDir < 0) {
      if (!index.passed(query.scope)) {
        // the folder may still be on its way: other folders' files would only be noise
        worker.run = null;
        if (worker.waitingQueryId !== query.id)
          post({
            type: "result",
            id: query.id,
            result: { items: [], total: 0, dirs: 0, done: false },
            ms: 0,
            scope: false,
            wait: true,
          });
        worker.waitingQueryId = query.id;
        return;
      }
      // not in the list at all: search the whole patch and say so
      scope = false;
      scopeDir = 0;
    }
  }
  worker.waitingQueryId = -1;
  const previous = worker.run;
  worker.run = {
    query,
    steps: index.search(query.text, scopeDir, query.limit),
    startedAt: now(),
    shownAt: now(),
    scope,
    folderComplete: scope && !!query.scope && index.passed(query.scope),
  };
  if (!previous) channel.port2.postMessage(0);
}

/** Run the current query for one slice, posting results when final or every ~100 ms. */
function step() {
  const run = worker.run;
  if (!run) return;
  const end = now() + 8;
  const finalize = (result: Result) => (run.folderComplete ? { ...result, done: true } : result);
  for (;;) {
    const next = run.steps.next();
    if (next.done) {
      post({
        type: "result",
        id: run.query.id,
        result: finalize(next.value),
        ms: now() - run.startedAt,
        scope: run.scope,
      });
      if (run.folderComplete) worker.finalQueryId = run.query.id;
      if (worker.run === run) worker.run = null;
      return;
    }
    const time = now();
    // the top-K just became final: show it now and keep counting; long scans also show
    // what they have every ~100 ms
    if (next.value && (next.value.now || time - run.shownAt > 100)) {
      run.shownAt = time;
      post({
        type: "result",
        id: run.query.id,
        result: finalize(next.value()),
        ms: time - run.startedAt,
        scope: run.scope,
      });
    }
    if (time > end) break;
  }
  channel.port2.postMessage(0);
}
