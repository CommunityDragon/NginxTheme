// Queries: one runs at a time, in slices of ~8 ms; a newer query replaces it between slices.
import type { Result } from "../../lib/search/search-index.ts";
import { now, post, type Query, worker } from "./state.ts";

const mc = new MessageChannel();
mc.port1.onmessage = () => step();

export function start(nq: Query) {
  const idx = worker.idx;
  if (!idx) return;
  let sd = 0;
  let scope = true;
  if (nq.scope) {
    sd = idx.findDir(nq.scope);
    if (sd < 0) {
      if (!idx.passed(nq.scope)) {
        // the folder may still be on its way: other folders' files would only be noise
        worker.run = null;
        if (worker.pend !== nq.id)
          post({
            t: "r",
            id: nq.id,
            res: { items: [], total: 0, dirs: 0, done: false },
            ms: 0,
            scope: false,
            wait: true,
          });
        worker.pend = nq.id;
        return;
      }
      // not in the list at all: search the whole patch and say so
      scope = false;
      sd = 0;
    }
  }
  worker.pend = -1;
  const was = worker.run;
  worker.run = {
    q: nq,
    it: idx.search(nq.q, sd, nq.limit),
    t: now(),
    shown: now(),
    scope,
    all: scope && !!nq.scope && idx.passed(nq.scope),
  };
  if (!was) mc.port2.postMessage(0);
}

function step() {
  const r = worker.run;
  if (!r) return;
  const end = now() + 8;
  const fin = (res: Result) => (r.all ? { ...res, done: true } : res);
  for (;;) {
    const x = r.it.next();
    if (x.done) {
      post({
        t: "r",
        id: r.q.id,
        res: fin(x.value),
        ms: now() - r.t,
        scope: r.scope,
      });
      if (r.all) worker.over = r.q.id;
      if (worker.run === r) worker.run = null;
      return;
    }
    const tn = now();
    // the top-K just became final: show it now and keep counting; long scans also show
    // what they have every ~100 ms
    if (x.value && (x.value.now || tn - r.shown > 100)) {
      r.shown = tn;
      post({
        t: "r",
        id: r.q.id,
        res: fin(x.value()),
        ms: tn - r.t,
        scope: r.scope,
      });
    }
    if (tn > end) break;
  }
  mc.port2.postMessage(0);
}
