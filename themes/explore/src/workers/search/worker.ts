// Search worker: download, index, persist and query files.exported.txt off the main thread.
// Message shapes live in ./protocol.ts, the IndexedDB cache in ./cache.ts, the source URLs in ./source.ts.
import { Index, type Result, type Snap } from "../../lib/search/index.ts";
import { idbGet, idbPut, touch } from "./cache.ts";
import type { In, Out, State } from "./protocol.ts";
import { listUrl, type Val, validator } from "./source.ts";

const post = (m: Out) =>
  (self as unknown as { postMessage(m: Out): void }).postMessage(m);
const now = () => performance.now();

let base = "";
let idx: Index | null = null;
let st: State = { patch: "", phase: "net", pct: 0, files: 0, bytes: 0, ms: {} };
let gen = 0; // load generation; a newer open() abandons older loads
let t0 = 0;
let full = false; // a real open (not a peek) asked for this patch
let parked: (() => void) | null = null; // network step a peek put off

const state = (p: Partial<State>) => {
  st = { ...st, ...p, ms: { ...st.ms, ...p.ms } };
  post({ t: "st", st });
};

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
    idx = fresh;
    state({ phase: "net", pct: -1, files: 0, bytes: 0 });
  }
  let res: Response;
  try {
    res = await fetch(listUrl(base, patch), {
      cache: hasCache ? "no-cache" : "default",
    });
  } catch {
    if (g === gen && live)
      state({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
      });
    return;
  }
  if (g !== gen) return;
  if (!res.ok || !res.body) {
    if (live)
      state({ phase: "error", err: res.status === 404 ? "missing" : "failed" });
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
      if (g !== gen) {
        rd.cancel().catch(() => {});
        return;
      }
      if (done) break;
      if (!got) state({ ms: { first: now() - t0 } });
      fresh.push(value);
      got += value.length;
      const tn = now();
      if (live && tn - tick > 100) {
        tick = tn;
        state({ pct: size ? Math.min(got / size, 0.99) : -1, files: fresh.n });
        // re-run the open query on what has arrived so far, at most ~3x a second; a query
        // waiting for its folder checks on every tick
        // (not once its folder's results are final: the folder is complete)
        if (q && !run && q.id !== over && (pend === q.id || tn - rerun > 300)) {
          rerun = tn;
          start(q);
        }
      }
    }
  } catch {
    if (g === gen && live)
      state({
        phase: "error",
        err: navigator.onLine === false ? "offline" : "failed",
        files: fresh.n,
      });
    return;
  }
  fresh.finish();
  if (g !== gen) return;
  idx = fresh;
  state({
    phase: "ready",
    pct: 1,
    files: fresh.n,
    bytes: fresh.bytes(),
    src: "net",
    err: undefined,
    ms: { full: now() - t0 },
  });
  if (q) start(q);
  // persist off the critical path
  setTimeout(async () => {
    const ts = now();
    const m = await val;
    const ok = await idbPut(
      patch,
      m && m.v !== "none" ? m.v : hv,
      fresh.save(),
    );
    if (g === gen) state({ src: ok ? "idb" : "mem", ms: { save: now() - ts } });
  }, 50);
}

async function open(patch: string, peek: boolean) {
  const g = ++gen;
  t0 = now();
  idx = null;
  run = null;
  pend = -1;
  full = !peek;
  parked = null;
  st = { patch, phase: "idb", pct: 0, files: 0, bytes: 0, ms: {} };
  state({});
  let val = peek ? null : validator(base, patch);
  const rec = await idbGet(patch);
  const read = now() - t0;
  if (g !== gen) return;
  if (rec) {
    const x = Index.load(rec.meta, rec.buf);
    idx = x;
    // decode the remaining name pieces while nothing else runs (queries decode on demand)
    const warm = () => {
      if (idx !== x) return;
      if (run || !x.warm(6)) setTimeout(warm, run ? 20 : 0);
    };
    setTimeout(warm, 0);
    state({
      phase: "ready",
      pct: 1,
      files: idx.n,
      bytes: idx.bytes(),
      src: "idb",
      ms: { read, idb: now() - t0 },
    });
    if (q) start(q);
    // stale-while-revalidate: rebuild in the background only if the list changed
    const check = async () => {
      val ??= validator(base, patch);
      const v = val;
      const nv = await v;
      if (g !== gen) return;
      if (nv && nv.v !== rec.v && nv.v !== "none") download(g, patch, v, true);
      else touch(patch, rec.v);
    };
    if (full) check();
    else parked = check;
    return;
  }
  const net = () => download(g, patch, val ?? validator(base, patch), false);
  if (full) await net();
  else parked = net;
}

// ------------------------------------------------------------------ queries
// One query runs at a time, in slices of ~8 ms; a newer query replaces it between slices.
type Q = Extract<In, { t: "q" }>;
let q: Q | null = null;
let pend = -1; // id of the query told its folder is still downloading
let over = -1; // id of the query whose folder was complete: its results are final
let run: {
  q: Q;
  it: Generator<Snap | undefined, Result, void>;
  t: number;
  shown: number;
  scope: boolean;
  /** the folder searched is all there (the rest of the list still downloading): results are final */
  all: boolean;
} | null = null;
const mc = new MessageChannel();
mc.port1.onmessage = () => step();

function start(nq: Q) {
  if (!idx) return;
  let sd = 0;
  let scope = true;
  if (nq.scope) {
    sd = idx.findDir(nq.scope);
    if (sd < 0) {
      if (!idx.passed(nq.scope)) {
        // the folder may still be on its way: other folders' files would only be noise
        run = null;
        if (pend !== nq.id)
          post({
            t: "r",
            id: nq.id,
            res: { items: [], total: 0, dirs: 0, done: false },
            ms: 0,
            scope: false,
            wait: true,
          });
        pend = nq.id;
        return;
      }
      // not in the list at all: search the whole patch and say so
      scope = false;
      sd = 0;
    }
  }
  pend = -1;
  const was = run;
  run = {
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
  const r = run;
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
      if (r.all) over = r.q.id;
      if (run === r) run = null;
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

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  if (m.t === "open") {
    base = m.base;
    if (m.patch !== st.patch || st.phase === "error") open(m.patch, !!m.peek);
    else {
      if (!m.peek && !full) {
        // a peek read IndexedDB; now the palette is open, go to the network too
        full = true;
        const p = parked;
        parked = null;
        p?.();
      }
      post({ t: "st", st });
    }
  } else if (m.t === "retry") {
    if (st.patch) open(st.patch, false);
  } else {
    q = m.q.trim() ? m : null;
    if (!q) run = null;
    else if (idx) start(q);
  }
};
