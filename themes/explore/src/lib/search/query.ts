// Query side of the index: parse the terms, mark matching directories, test block signatures,
// rank and collect hits. Functions take the Index they read (`ix`); the loops live in ./scan.ts.
import type { Index } from "./index.ts";
import {
  dirPass,
  endsOk,
  folderKeys,
  orBit,
  ownBlocks,
  radix,
  sigPass,
  Top,
} from "./scan.ts";
import { BIG, NONE, startHash, stemMix } from "./signature.ts";
import { bnd, CLS, decodeOut, encode } from "./text.ts";
import type { Glob, Hit, Result, Snap, Term, U32 } from "./types.ts";

function terms(ix: Index, q: string): { t: Term[]; globs: Glob[] } {
  const t: Term[] = [];
  const globs: Glob[] = [];
  const add = (s: string, rank: boolean) => {
    if (t.length >= 16 || t.some((x) => x.s === s && x.rank === rank)) return;
    const ls = s.lastIndexOf("/");
    const head = ls < 0 ? "" : s.slice(0, ls + 1);
    const tail = ls < 0 ? s : s.slice(ls + 1);
    t.push({
      s,
      head,
      tail,
      rank,
      g: head && !tail ? [] : grams(ix, tail),
      st: tail ? startGrams(ix, tail) : [],
      sm: tail ? stemBits(ix, tail) : [],
      wd: wordGrams(s),
      nm: !head || !!tail,
    });
  };
  for (const w of encode(q.trim()).split(/\s+/)) {
    if (!w) continue;
    if (w.includes("*")) {
      const parts = w.split("*").filter(Boolean);
      if (!parts.length) continue;
      globs.push({ parts, a0: w[0] !== "*", a1: w[w.length - 1] !== "*" });
      for (const p of parts) add(p, false);
    } else add(w, true);
  }
  return { t, globs };
}

function stemBits(ix: Index, s: string): number[] {
  let h = 0x811c9dc5;
  for (let k = 0; k < s.length; k++)
    h = Math.imul(h ^ (s.charCodeAt(k) & 255), 16777619);
  const m = stemMix(h);
  return [ix.T0 + (m & 1023), ix.T0 + ((m >>> 10) & 1023)];
}

function startGrams(ix: Index, s: string): number[] {
  let pk = 0;
  const g: number[] = [];
  for (let k = 0; k < Math.min(s.length, 4); k++) {
    pk = (pk << 6) | CLS[s.charCodeAt(k) & 255];
    g.push(ix.S0 + startHash(pk, k));
  }
  return g;
}

function wordGrams(s: string): number[] | null {
  if (bnd(s.charCodeAt(0))) return null;
  const c0 = CLS[s.charCodeAt(0) & 255];
  const g: number[] = [];
  for (const sep of [37, 38, 39, 40]) g.push((sep << 6) | c0);
  return g;
}

function grams(ix: Index, s: string): number[] {
  const g: number[] = [];
  const seen = new Set<number>();
  const put = (bit: number) => {
    if (seen.has(bit)) return;
    seen.add(bit);
    g.push(bit);
  };
  const tri = ix.p.tri;
  for (let i = 1; i < s.length; i++) {
    const c1 = CLS[s.charCodeAt(i - 1) & 255];
    const c = CLS[s.charCodeAt(i) & 255];
    const b = (c1 << 6) | c;
    put(b);
    if (tri && i > 1)
      put(
        BIG +
          (Math.imul((CLS[s.charCodeAt(i - 2) & 255] << 12) | b, 0x9e3779b1) >>>
            (32 - tri)),
      );
  }
  return g;
}

/** run a query; a generator so the worker can slice it and drop it when stale.
 *  During the scan it yields functions that snapshot the current top hits. */
export function* search(
  ix: Index,
  q: string,
  scopeDir = 0,
  limit = 50,
): Generator<Snap | undefined, Result, void> {
  // the loops live in prepare()'s closures: V8 optimizes those, not a generator's own body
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

/** segments matching a piece of a "/" term: 0 suffix ("…ins/"), 1 exact, 2 prefix ("/ba…") */
function segMatch(ix: Index, p: string, how: 0 | 1 | 2): number[] | null {
  if (!p) return how === 1 ? [] : null;
  const segOff = ix.segOff;
  const sgs = ix.segStr;
  const r: number[] = [];
  const pat = how === 0 ? `${p}\n` : how === 1 ? `\n${p}\n` : `\n${p}`;
  const sh = how === 0 ? 0 : 1;
  let g = 0;
  for (let x = sgs.indexOf(pat); x >= 0; x = sgs.indexOf(pat, x + 1)) {
    const at = x + sh;
    while (segOff[g + 1] <= at) g++;
    r.push(g);
  }
  return r;
}

/** dirs in [lo, hi) whose segment is in segs (null = any) and, if given, whose parent is
 *  marked in prev; returned as a mark array plus the list of marked dirs */
function dirsOf(
  ix: Index,
  segs: number[] | null,
  prev: Uint8Array | null,
  lo: number,
  hi: number,
  inScope: Uint8Array | null,
): [Uint8Array, U32] {
  const r = new Uint8Array(ix.nd);
  const par = ix.dirPar;
  let l: U32;
  let c = 0;
  if (!segs) {
    l = new Uint32Array(Math.max(0, hi - lo));
    for (let d = lo; d < hi; d++)
      if ((!prev || prev[par[d]]) && (!inScope || inScope[d])) {
        r[d] = 1;
        l[c++] = d;
      }
    return [r, l.subarray(0, c)];
  }
  const s0 = ix.segDir0;
  const sl = ix.segDirs;
  let m = 0;
  for (const g of segs) m += s0[g + 1] - s0[g];
  l = new Uint32Array(m);
  for (const g of segs)
    for (let k = s0[g]; k < s0[g + 1]; k++) {
      const d = sl[k];
      if (
        d >= lo &&
        d < hi &&
        !r[d] &&
        (!prev || prev[par[d]]) &&
        (!inScope || inScope[d])
      ) {
        r[d] = 1;
        l[c++] = d;
      }
    }
  return [r, l.subarray(0, c)];
}

function prepare(
  ix: Index,
  q: string,
  scopeDir: number,
  limit: number,
):
  | Result
  | {
      nc: number;
      scan: (j: number, score: boolean) => void;
      bound: (j: number) => number;
      kth: () => number;
      snap: (settled: boolean) => Snap;
      end: () => Result;
    } {
  ix.syncDirs();
  if (!ix.done) ix.flushStart(false); // the incomplete last block: bits in both halves
  const { t, globs } = terms(ix, q);
  const T = t.length;
  if (!T) return { items: [], total: 0, dirs: 0, done: ix.done };
  const nd = ix.nd;
  const n = ix.n;
  const B = ix.B;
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
  const ds = ix.dirStr;
  const dirOff = ix.dirOff;
  const dirPar = ix.dirPar;
  const dirSeg = ix.dirSeg;
  const sorted = ix.sorted;
  const dm = ix.dm;
  const dc = ix.dc;
  dm.fill(0);
  dc.fill(0);
  // scope: dirs (sd, subEnd) and, when sorted, files [dirFirst, dirEnd)
  const sd = scopeDir;
  // (unsorted input: subtrees aren't contiguous, so fall back to a per-dir prefix test)
  const lo = sorted && sd ? sd + 1 : 1;
  const hi = sorted && sd ? ix.subEnd[sd] : nd;
  let f0 = 0;
  let f1 = n;
  let inScope: Uint8Array | null = null;
  if (sd) {
    if (sorted) {
      f0 = ix.dirFirst[sd];
      f1 = ix.dirEnd[sd] || f0;
    } else {
      inScope = new Uint8Array(nd);
      const pre = dirPath(ix, sd, false);
      for (let d = 0; d < nd; d++)
        inScope[d] = +(d !== sd && ds.startsWith(pre, dirOff[d]));
    }
  }
  const all = (1 << T) - 1 || -1;
  // 1. which dirs contain each term (relative to the scope).
  // Terms without "/" are matched against the ~7k unique path segments, then inherited
  // down the tree. Terms with "/" are split into segments and chained up the parents:
  // "ins/x/ba" = a dir whose segment ends in "ins", a child named "x", a child starting "ba".
  const ns = ix.ns;
  const segOff = ix.segOff;
  const sgs = ix.segStr;
  const segBits = new Uint32Array(ns);
  const segTier = new Uint8Array(ns * T);
  const segPos = new Uint8Array(ns * T);
  const nb = ix.blocks();
  const b0 = f0 >> bs;
  const b1 = f1 ? ((f1 - 1) >> bs) + 1 : 0;
  const NW = (nb + 31) >> 5;
  const D = new Uint32Array(NW * T);
  const F = new Uint32Array(NW * T);
  // "/" terms with a tail: names can only match directly in a dir ending with the head
  // (blocks between that dir's first and last own file)
  let DC: U32 | null = null;
  const own = ix.own;
  own.fill(0);
  const s0 = ix.segDir0;
  const sl = ix.segDirs;
  for (let i = 0; i < T; i++) {
    const bit = 1 << i;
    const s = t[i].s;
    if (!t[i].head) {
      let g = 0;
      for (let x = sgs.indexOf(s); x >= 0; x = sgs.indexOf(s, segOff[g + 1])) {
        while (segOff[g + 1] <= x) g++;
        segBits[g] |= bit;
        const pos = x - segOff[g];
        segPos[g * T + i] = Math.min(pos, 62);
        segTier[g * T + i] =
          pos === 0
            ? s.length === segOff[g + 1] - 1 - segOff[g]
              ? 0
              : 1
            : bnd(sgs.charCodeAt(x - 1))
              ? 2
              : 3;
        for (let k = s0[g]; k < s0[g + 1]; k++) {
          const d = sl[k];
          if (d >= lo && d < hi && (!inScope || inScope[d])) own[d] |= bit;
        }
      }
      continue;
    }
    const parts = t[i].head.split("/");
    parts.pop();
    // E: dir path ends with the head (its first part may be the end of a longer segment)
    let E: Uint8Array | null = null;
    let EL: U32 | null = null;
    for (let k = 0; k < parts.length; k++)
      [E, EL] = dirsOf(
        ix,
        segMatch(ix, parts[k], k ? 1 : 0),
        E,
        lo,
        hi,
        inScope,
      );
    if (!E || !EL) continue;
    const tail = t[i].tail;
    if (!tail) {
      orBit(own, EL, bit);
      continue;
    }
    if (sorted && !DC) DC = new Uint32Array(NW * T);
    orBit(dc, EL, bit);
    if (DC) ownBlocks(DC, i * NW, EL, ix.dirOwn0, ix.dirOwn1, bs);
    orBit(own, dirsOf(ix, segMatch(ix, tail, 2), E, lo, hi, inScope)[1], bit);
  }

  // Ranking key (lower is better), packed into one float:
  //   tier (sum over ranked terms: 0 exact/stem, 1 name prefix, 2 word start, 3 inside a word,
  //   4 only in a folder), then depth, name length, match position, folder-before-file, id.
  // Tier, depth and length come first so a block's best possible key can be bounded from its
  // signature and its smallest (depth, length): blocks are visited best-bound first and the
  // top-K is final as soon as the next bound can't beat the K-th key. Counting the rest of
  // the matches continues afterwards (cheaper, and cancellable).
  const top = new Top(limit);
  const SH = 4194304; // 2^22 ids; bit 22 = folder; the rest is the rank
  const rankAll = t.reduce((m, x, i) => (x.rank ? m | (1 << i) : m), 0);
  // terms that make a folder a hit with its own name: plain terms, and "/" terms whose
  // tail (or, without a tail, last head part) names it
  const hitRank = t.reduce(
    (m, x, i) =>
      x.rank && (!x.head || x.tail || x.head.length > 1) ? m | (1 << i) : m,
    0,
  );

  // 2. inherit matches down the tree; per term, candidate blocks from folders:
  //    D = a file's dir contains term i, F = every file's dir does
  let hitDirs: U32;
  if (sorted)
    hitDirs = dirPass(
      own,
      dm,
      ix.subEnd,
      ix.dirFirst,
      ix.dirEnd,
      lo,
      hi,
      T,
      bs,
      NW,
      D,
      F,
      hitRank,
      all,
    );
  else {
    // unsorted input: dirs aren't in preorder ranges, so walk them all (parents come first)
    const hd: number[] = [];
    for (let d = lo; d < hi; d++) {
      if (inScope && !inScope[d]) continue;
      dm[d] = own[d] | dm[dirPar[d]];
      if (own[d] & hitRank && (dm[d] & all) === all) hd.push(d);
    }
    hitDirs = Uint32Array.from(hd);
    const fd = ix.fileDir;
    for (let f = 0; f < n; f++) {
      const m = dm[fd[f]];
      if (m)
        for (let i = 0; i < T; i++)
          if (m & (1 << i))
            D[i * NW + (f >> (bs + 5))] |= 1 << ((f >> bs) & 31);
    }
  }

  // 3. folders whose own name matches
  let dirs = 0;
  if (!globs.length && !t.some((x) => x.head && x.rank)) {
    folderKeys(
      hitDirs,
      dirSeg,
      segBits,
      segTier,
      segPos,
      segOff,
      ix.dirDepth,
      rankAll,
      T,
      top,
    );
    dirs = hitDirs.length;
  } else if (!globs.length)
    for (const d of hitDirs) {
      const g = dirSeg[d];
      const m = segBits[g] & rankAll;
      let tier = 0;
      let pos = 63;
      for (let i = 0; i < T; i++) {
        const ti = t[i];
        if (!ti.rank) continue;
        if (m & (1 << i)) {
          tier += segTier[g * T + i];
          if (pos === 63) pos = segPos[g * T + i];
        } else if (ti.head && own[d] & hitRank & (1 << i)) {
          // the dir's own name is the tail (prefix match) or ends the head (suffix match)
          const sl = segOff[g + 1] - 1 - segOff[g];
          const x =
            ti.tail ||
            ti.head.slice(ti.head.lastIndexOf("/", ti.head.length - 2) + 1, -1);
          const at = ti.tail ? 0 : sl - x.length;
          tier +=
            x.length === sl
              ? 0
              : ti.tail
                ? 1
                : bnd(sgs.charCodeAt(segOff[g] + at - 1))
                  ? 2
                  : 3;
          if (pos === 63) pos = Math.min(at, 62);
        } else tier += 4;
      }
      dirs++;
      const len = Math.min(segOff[g + 1] - 1 - segOff[g], 255);
      top.put(
        ((((tier * 32 + Math.min(ix.dirDepth[d], 31)) * 256 + len) * 64 + pos) *
          2 +
          1) *
          SH +
          d,
      );
    }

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
  const nmk = new Uint32Array(nb ? b1 : 0); // per block: terms whose name signature passed (+ bit 31: all files match via folders)
  const nc = sigPass(
    t,
    ix.sig,
    ix.W,
    b0,
    b1,
    L2,
    D,
    F,
    DC,
    NW,
    ix.bmin,
    ix.bmin2,
    nmk,
    ob,
    ok20,
  );
  const [cand, cv] = radix(ob, ok20, nc);

  // 5. scan candidates best-bound first
  const nameOff = ix.nameOff;
  const fileDir = ix.fileDir;
  const depth = ix.dirDepth;
  const nt = new Uint8Array(B * T);
  const np = new Uint8Array(B);
  const PF = ix.PF;
  // end-anchored glob parts without "/" ("*.ogg"): the name itself must end with them
  const gEnd = globs
    .filter((g) => g.a1 && !g.parts[g.parts.length - 1].includes("/"))
    .map((g) => g.parts[g.parts.length - 1]);
  let total = 0;
  let pk = -1;
  let pc = "";
  let pBase = 0;
  const scan = (j: number, score: boolean) => {
    const b = cand[j];
    const w = b >> 5;
    const bm = 1 << (b & 31);
    const nameMask = nmk[b] & 0x7fffffff;
    let fa = b << bs;
    let fe = fa + B;
    if (fa < f0) fa = f0;
    if (fe > f1) fe = f1;
    const bulk = nmk[b] >>> 31 && !globs.length && !inScope;
    if (bulk) {
      // every file matches only through its folders
      total += fe - fa;
      hitBlocks[w] |= bm;
      if (!score) return;
    }
    // per-file name tiers for terms whose signature passed
    nt.fill(NONE, 0, (fe - fa) * T);
    np.fill(63);
    const k0 = (fa / PF) | 0;
    if (k0 !== pk) {
      pk = k0;
      [pc, , pBase] = ix.piece(k0);
    }
    let blk = "";
    let bo = 0;
    if (nameMask || gEnd.length) {
      bo = nameOff[fa] - pBase;
      blk = pc.slice(bo, nameOff[fe] - pBase);
    }
    for (let i = 0; i < T; i++) {
      if (!(nameMask & (1 << i))) continue;
      const ti = t[i];
      if (ti.head) {
        if (!ti.tail) continue;
        for (let f = fa; f < fe; f++) {
          if (!(dc[fileDir[f]] & (1 << i))) continue;
          const s = nameOff[f] - pBase - bo;
          if (blk.startsWith(ti.tail, s)) {
            const nl = nameOff[f + 1] - nameOff[f] - 1;
            nt[(f - fa) * T + i] =
              ti.tail.length === nl || blk[s + ti.tail.length] === "." ? 0 : 1;
            if (ti.rank && np[f - fa] === 63) np[f - fa] = 0;
          }
        }
        continue;
      }
      const s = ti.s;
      const sep = bnd(s.charCodeAt(0));
      let f = fa;
      for (let x = blk.indexOf(s); x >= 0; x = blk.indexOf(s, x + 1)) {
        while (nameOff[f + 1] - pBase - bo <= x) f++;
        const st = nameOff[f] - pBase - bo;
        const pos = x - st;
        const nl = nameOff[f + 1] - nameOff[f] - 1;
        const tier =
          pos === 0
            ? s.length === nl || blk.charCodeAt(x + s.length) === 46
              ? 0
              : 1
            : sep || bnd(blk.charCodeAt(x - 1))
              ? 2
              : 3;
        const o = (f - fa) * T + i;
        if (tier < nt[o]) nt[o] = tier;
        if (ti.rank && np[f - fa] === 63) np[f - fa] = Math.min(pos, 62);
        x = nameOff[f + 1] - pBase - bo - 1; // first hit per name is enough
      }
    }
    let hit = false;
    for (let f = fa; f < fe; f++) {
      const d = fileDir[f];
      if (inScope && !inScope[d]) continue;
      const m = dm[d];
      const o = (f - fa) * T;
      let tier = 0;
      let good = true;
      for (let i = 0; i < T; i++) {
        const v = nt[o + i];
        if (v !== NONE) tier += t[i].rank ? v : 0;
        else if (m & (1 << i)) tier += t[i].rank ? 4 : 0;
        else {
          good = false;
          break;
        }
      }
      if (!good) continue;
      if (
        gEnd.length &&
        !endsOk(
          blk,
          gEnd,
          nameOff[f] - pBase - bo,
          nameOff[f + 1] - pBase - bo - 1,
        )
      )
        continue;
      if (globs.length && !globOk(ix, globs, f, d)) continue;
      hit = true;
      if (!bulk) total++;
      if (!score) continue;
      const nl = Math.min(nameOff[f + 1] - nameOff[f] - 1, 255);
      top.put(
        (((tier * 32 + Math.min(depth[d], 31)) * 256 + nl) * 64 + np[f - fa]) *
          2 *
          SH +
          f,
      );
    }
    if (hit) hitBlocks[w] |= bm;
  };
  const snap = (settled: boolean): Snap => {
    const fn: Snap = () => ({
      items: hits(ix, top.keys, top.kn, t),
      total: total + dirs,
      dirs,
      done: ix.done,
      partial: true,
      settled,
    });
    fn.now = settled;
    return fn;
  };
  return {
    nc,
    scan,
    // lower bound on any key in candidate j: its (tier, depth, length), position 0 or 63,
    // and its first file id (ties on everything else go to the lower id)
    bound: (j) =>
      ((cv[j] >>> 1) * 64 + (cv[j] & 1) * 63) * 2 * SH + cand[j] * B,
    kth: () => top.kth(),
    snap,
    end: () => {
      const res: Result = {
        items: hits(ix, top.keys, top.kn, t),
        total: total + dirs,
        dirs,
        done: ix.done,
      };
      ix.last = { key, scope: scopeDir, n, blocks: hitBlocks, res };
      return res;
    },
  };
}

function hits(ix: Index, keys: Float64Array, kn: number, t: Term[]): Hit[] {
  const SH = 4194304;
  const items: Hit[] = [];
  for (let k = 0; k < kn; k++) {
    const v = keys[k];
    const id = v % SH;
    items.push(Math.floor(v / SH) % 2 ? dirHit(ix, id, t) : fileHit(ix, id, t));
  }
  return items;
}

function globOk(ix: Index, gl: Glob[], f: number, d: number): boolean {
  const path = dirPath(ix, d, false) + name(ix, f, false);
  for (const g of gl) {
    let at = 0;
    for (let k = 0; k < g.parts.length; k++) {
      const pt = g.parts[k];
      let x = path.indexOf(pt, at);
      if (k === 0 && g.a0)
        while (x > 0 && path[x - 1] !== "/") x = path.indexOf(pt, x + 1);
      if (k === g.parts.length - 1 && g.a1) {
        const y = path.length - pt.length;
        x =
          y >= at &&
          path.startsWith(pt, y) &&
          (k || !g.a0 || y === 0 || path[y - 1] === "/")
            ? y
            : -1;
      }
      if (x < 0) return false;
      at = x + pt.length;
    }
  }
  return true;
}

function dirPath(ix: Index, d: number, orig: boolean): string {
  const s = orig && ix.dirStrO ? ix.dirStrO : ix.dirStr;
  return s.slice(ix.dirOff[d], ix.dirOff[d + 1] - 1);
}

function name(ix: Index, f: number, orig: boolean): string {
  const [p, po, base] = ix.piece((f / ix.PF) | 0);
  return (orig && po ? po : p).slice(
    ix.nameOff[f] - base,
    ix.nameOff[f + 1] - base - 1,
  );
}

function hl(low: string, from: number, t: Term[]): number[] {
  const r: number[] = [];
  for (const x of t) {
    let i = low.indexOf(x.s, from);
    if (i < 0) i = low.lastIndexOf(x.s);
    if (i >= 0) r.push(i, i + x.s.length);
  }
  return r;
}

function fileHit(ix: Index, f: number, t: Term[]): Hit {
  const d = ix.fileDir[f];
  const dp = dirPath(ix, d, false);
  const low = dp + name(ix, f, false);
  return {
    p: decodeOut(dirPath(ix, d, true) + name(ix, f, true)),
    n: dp.length,
    d: 0,
    h: hl(low, dp.length, t),
  };
}

function dirHit(ix: Index, d: number, t: Term[]): Hit {
  const low = dirPath(ix, d, false);
  const ns = low.lastIndexOf("/", low.length - 2) + 1;
  return {
    p: decodeOut(dirPath(ix, d, true)),
    n: ns,
    d: 1,
    h: hl(low, ns, t),
  };
}
