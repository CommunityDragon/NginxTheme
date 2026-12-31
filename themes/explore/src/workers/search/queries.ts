// Queries: one runs at a time, in slices of ~8 ms; a newer query replaces it between slices.
// Each slice is a MessageChannel message, which yields to incoming messages (unlike a loop) and
// is not clamped like setTimeout.
import { oneOfEach } from "../../lib/search/one-of-each.ts";
import type { Result } from "../../lib/search/types.ts";
import { now, post, type Query, type Run, worker } from "./worker-state.ts";

const channel = new MessageChannel();
channel.port1.onmessage = () => step();

/** a slice's length, in ms */
const SLICE_MS = 8;
/** how often a long scan shows what it has, in ms */
const SHOW_EVERY_MS = 100;

/**
 * Start (or replace) the running query. A scope folder not seen yet while the list still
 * downloads answers `wait`; one missing from a complete list searches the whole patch.
 */
export function runQuery(query: Query) {
  const index = worker.index;
  if (!index) {
    return;
  }

  const scopeDir = query.scope ? index.findDir(query.scope) : 0;
  const isScopeMissing = scopeDir < 0;
  if (isScopeMissing && !index.passed(query.scope)) {
    waitForScope(query);
    return;
  }

  // a scope not in the list at all: search the whole patch and say so
  const scope = !isScopeMissing;
  worker.waitingQueryId = -1;
  const previous = worker.run;
  worker.run = {
    query,
    steps: index.search(query.text, scope ? scopeDir : 0, query.limit),
    startedAt: now(),
    shownAt: now(),
    scope,
    folderComplete: scope && query.scope !== "" && index.passed(query.scope),
  };

  if (!previous) {
    channel.port2.postMessage(0);
  }
}

/** the scope folder may still be on its way: other folders' files would only be noise */
function waitForScope(query: Query) {
  worker.run = null;
  if (worker.waitingQueryId !== query.id) {
    post({
      type: "result",
      id: query.id,
      result: { items: [], total: 0, dirs: 0, done: false },
      ms: 0,
      scope: false,
      wait: true,
    });
  }
  worker.waitingQueryId = query.id;
}

/** Run the current query for one slice, posting results when final or every ~100 ms. */
function step() {
  const run = worker.run;
  if (!run) {
    return;
  }

  const end = now() + SLICE_MS;
  for (;;) {
    const next = run.steps.next();
    if (next.done) {
      finishRun(run, next.value);
      return;
    }

    const time = now();
    // the top-K just became final: show it now and keep counting; long scans also show what they
    // have every ~100 ms
    const snapshot = next.value;
    const isShowTime =
      snapshot !== undefined && (snapshot.now === true || time - run.shownAt > SHOW_EVERY_MS);
    if (isShowTime) {
      run.shownAt = time;
      postResult(run, snapshot(), time);
    }
    if (time > end) {
      break;
    }
  }

  channel.port2.postMessage(0);
}

function finishRun(run: Run, result: Result) {
  const text = oneOfEach(run.query.text);
  const isFinal = result.done || run.folderComplete;
  if (isFinal && result.items.length === 0 && text !== run.query.text) {
    worker.run = null;
    runQuery({ ...run.query, text });
    return;
  }

  postResult(run, result, now());
  if (run.folderComplete) {
    worker.finalQueryId = run.query.id;
  }
  if (worker.run === run) {
    worker.run = null;
  }
}

/** the run's result so far; in a scope folder whose list is complete it is final */
function postResult(run: Run, result: Result, time: number) {
  post({
    type: "result",
    id: run.query.id,
    result: run.folderComplete ? { ...result, done: true } : result,
    ms: time - run.startedAt,
    scope: run.scope,
  });
}
