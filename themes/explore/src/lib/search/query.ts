// Query side of the index: parse the terms (./query-terms.ts), mark matching directories
// (./query-dirs.ts, ./query-folders.ts), test block signatures, then rank and collect hits
// (./query-scan.ts, ./query-hits.ts). Functions take the Index they read (`ix`); the loops live
// in ./scan-dirs.ts and ./scan-blocks.ts.
import { inheritDirs, scopeOf, termDirs } from "./query-dirs.ts";
import { folderHits } from "./query-folders.ts";
import { type Scanner, scanner } from "./query-scan.ts";
import { terms } from "./query-terms.ts";
import { radix, sigPass } from "./scan-blocks.ts";
import type { Index } from "./search-index.ts";
import { Top } from "./top.ts";
import type { Result, Snap } from "./types.ts";

/** run a query; a generator so the worker can slice it and drop it when stale.
 *  During the scan it yields functions that snapshot the current top hits. */
export function* search(
  ix: Index,
  q: string,
  scopeDir = 0,
  limit = 50,
): Generator<Snap | undefined, Result, void> {
  // the loops live in scanner()'s closures (./query-scan.ts): V8 optimizes those, not a
  // generator's own body
  const r = prepare(ix, q, scopeDir, limit);
  if ("items" in r) return r;
  const { nc, scan, bound, kth, snap, end } = r;
  let t0 = performance.now();
  let j = 0;
  for (; j < nc; j++) {
    if (!ix.exhaustive && bound(j) >= kth()) break;
    scan(j, true);
    if ((j & 31) === 31 && performance.now() - t0 > 4) {
      yield snap(false);
      t0 = performance.now();
    }
  }
  if (j < nc) {
    // top-K is final; count the remaining matches
    yield snap(true);
    t0 = performance.now();
    for (; j < nc; j++) {
      scan(j, false);
      if ((j & 63) === 63 && performance.now() - t0 > 4) {
        yield snap(true);
        t0 = performance.now();
      }
    }
  }
  return end();
}

function prepare(ix: Index, q: string, scopeDir: number, limit: number): Result | Scanner {
  ix.syncDirs();
  if (!ix.done) ix.flushStart(false); // the incomplete last block: bits in both halves
  const { t, globs } = terms(ix, q);
  const T = t.length;
  if (!T) return { items: [], total: 0, dirs: 0, done: ix.done };
  const n = ix.n;
  const bs = ix.p.bs;
  const key = `${t.map((x) => `${x.rank ? "" : "*"}${x.s}`).join(" ")}|${globs.map((g) => `${g.a0}${g.parts}${g.a1}`)}`;
  const L = ix.last;
  if (
    L &&
    L.key === key &&
    L.scope === scopeDir &&
    L.n === n &&
    // a result from before the list finished says done:false; the same files are now final
    L.res.done === ix.done &&
    L.res.items.length >= Math.min(limit, L.res.total)
  )
    return L.res;
  ix.dm.fill(0);
  ix.dc.fill(0);
  const sc = scopeOf(ix, scopeDir);
  const all = (1 << T) - 1 || -1;
  const nb = ix.blocks();
  const b0 = sc.f0 >> bs;
  const b1 = sc.f1 ? ((sc.f1 - 1) >> bs) + 1 : 0;
  const NW = (nb + 31) >> 5;
  const D = new Uint32Array(NW * T);
  const F = new Uint32Array(NW * T);
  // 1. which dirs contain each term (relative to the scope).
  // Terms without "/" are matched against the ~7k unique path segments, then inherited
  // down the tree. Terms with "/" are split into segments and chained up the parents:
  // "ins/x/ba" = a dir whose segment ends in "ins", a child named "x", a child starting "ba".
  const seg = termDirs(ix, t, sc, NW);

  // Ranking key (lower is better), packed into one float:
  //   tier (sum over ranked terms: 0 exact/stem, 1 name prefix, 2 word start, 3 inside a word,
  //   4 only in a folder), then depth, name length, match position, folder-before-file, id.
  // Tier, depth and length come first so a block's best possible key can be bounded from its
  // signature and its smallest (depth, length): blocks are visited best-bound first and the
  // top-K is final as soon as the next bound can't beat the K-th key. Counting the rest of
  // the matches continues afterwards (cheaper, and cancellable).
  const top = new Top(limit);
  const rankAll = t.reduce((m, x, i) => (x.rank ? m | (1 << i) : m), 0);
  // terms that make a folder a hit with its own name: plain terms, and "/" terms whose
  // tail (or, without a tail, last head part) names it
  const hitRank = t.reduce(
    (m, x, i) => (x.rank && (!x.head || x.tail || x.head.length > 1) ? m | (1 << i) : m),
    0,
  );

  // 2. inherit matches down the tree; per term, candidate blocks from folders:
  //    D = a file's dir contains term i, F = every file's dir does
  const hitDirs = inheritDirs(ix, T, sc, NW, D, F, hitRank, all);

  // 3. folders whose own name matches
  const dirs = folderHits(ix, t, globs, hitDirs, seg, rankAll, hitRank, top);

  const L2 =
    L &&
    L.scope === scopeDir &&
    L.n === n &&
    L.key.split("|")[1] === "" &&
    !globs.length &&
    !L.key.includes("*") &&
    L.key
      .split("|")[0]
      .split(" ")
      .every((o) => t.some((x) => x.s.includes(o)))
      ? L.blocks
      : null;
  const hitBlocks = new Uint32Array(NW);

  // 4. signature test of every block in scope -> candidates with a lower bound on their key
  const ob = new Uint32Array(Math.max(0, b1 - b0));
  const ok20 = new Uint32Array(ob.length);
  // per block: terms whose name signature passed (+ bit 31: all files match via folders)
  const nmk = new Uint32Array(nb ? b1 : 0);
  const nc = sigPass(
    t,
    ix.sig,
    ix.W,
    b0,
    b1,
    L2,
    D,
    F,
    seg.DC,
    NW,
    ix.bmin,
    ix.bmin2,
    nmk,
    ob,
    ok20,
  );
  const [cand, cv] = radix(ob, ok20, nc);

  // 5. scan candidates best-bound first
  return scanner(ix, {
    t,
    globs,
    key,
    scopeDir,
    scope: sc,
    nmk,
    cand,
    cv,
    nc,
    hitBlocks,
    top,
    dirs,
  });
}
