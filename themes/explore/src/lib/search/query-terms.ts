// Query parsing: each word becomes a term with the signature bits a block must have to hold it
// (./signature.ts); words with "*" are globs whose parts become unranked terms.
import type { Index } from "./search-index.ts";
import { BIG, startHash, stemMix } from "./signature.ts";
import { bnd, CLS, encode } from "./text.ts";
import type { Glob, Term } from "./types.ts";

export function terms(ix: Index, q: string): { t: Term[]; globs: Glob[] } {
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
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ (s.charCodeAt(k) & 255), 16777619);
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
      put(BIG + (Math.imul((CLS[s.charCodeAt(i - 2) & 255] << 12) | b, 0x9e3779b1) >>> (32 - tri)));
  }
  return g;
}
