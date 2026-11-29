// Scanning a query's candidate blocks: per-file name tiers, the full match test and the ranking
// keys, plus snapshots and the final result. search() in ./query.ts drives it in slices.
import type { Scope } from "./query-dirs.ts";
import { globOk, hits } from "./query-hits.ts";
import { endsOk } from "./scan-blocks.ts";
import type { Index } from "./search-index.ts";
import { NONE } from "./signature.ts";
import { bnd } from "./text.ts";
import { SH, type Top } from "./top.ts";
import type { Glob, Result, Snap, Term, U32 } from "./types.ts";

export interface Scanner {
  /** candidate blocks */
  nc: number;
  /** scan candidate j; score: also rank its hits (else only count them) */
  scan: (j: number, score: boolean) => void;
  bound: (j: number) => number;
  kth: () => number;
  snap: (settled: boolean) => Snap;
  end: () => Result;
}

/** what prepare() in ./query.ts worked out for the scan */
export interface ScanInput {
  t: Term[];
  globs: Glob[];
  /** query key and scope, kept in ix.last with the result */
  key: string;
  scopeDir: number;
  scope: Scope;
  /** per block: terms whose name signature passed (+ bit 31: all files match via folders) */
  nmk: U32;
  /** candidate blocks, best bound first, and their bounds */
  cand: U32;
  cv: U32;
  nc: number;
  /** blocks with a hit, for narrowing the next query */
  hitBlocks: U32;
  top: Top;
  /** folder hits already in top */
  dirs: number;
}

export function scanner(ix: Index, input: ScanInput): Scanner {
  const { t, globs, key, scopeDir, nmk, cand, cv, nc, hitBlocks, top, dirs } = input;
  const { f0, f1, inScope } = input.scope;
  const T = t.length;
  const n = ix.n;
  const B = ix.B;
  const bs = ix.p.bs;
  const dm = ix.dm;
  const dc = ix.dc;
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
            nt[(f - fa) * T + i] = ti.tail.length === nl || blk[s + ti.tail.length] === "." ? 0 : 1;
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
        !endsOk(blk, gEnd, nameOff[f] - pBase - bo, nameOff[f + 1] - pBase - bo - 1)
      )
        continue;
      if (globs.length && !globOk(ix, globs, f, d)) continue;
      hit = true;
      if (!bulk) total++;
      if (!score) continue;
      const nl = Math.min(nameOff[f + 1] - nameOff[f] - 1, 255);
      top.put((((tier * 32 + Math.min(depth[d], 31)) * 256 + nl) * 64 + np[f - fa]) * 2 * SH + f);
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
    bound: (j) => ((cv[j] >>> 1) * 64 + (cv[j] & 1) * 63) * 2 * SH + cand[j] * B,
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
