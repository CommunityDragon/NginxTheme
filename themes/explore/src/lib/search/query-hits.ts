// A query's results: ranking keys back to paths (original case) with the spans to highlight,
// and the glob test, which needs the full path.
import type { Index } from "./search-index.ts";
import { decodeOut } from "./text.ts";
import { SH } from "./top.ts";
import type { Glob, Hit, Term } from "./types.ts";

export function hits(ix: Index, keys: Float64Array, kn: number, t: Term[]): Hit[] {
  const items: Hit[] = [];
  for (let k = 0; k < kn; k++) {
    const v = keys[k];
    const id = v % SH;
    items.push(Math.floor(v / SH) % 2 ? dirHit(ix, id, t) : fileHit(ix, id, t));
  }
  return items;
}

export function globOk(ix: Index, gl: Glob[], f: number, d: number): boolean {
  const path = dirPath(ix, d, false) + name(ix, f, false);
  for (const g of gl) {
    let at = 0;
    for (let k = 0; k < g.parts.length; k++) {
      const pt = g.parts[k];
      let x = path.indexOf(pt, at);
      if (k === 0 && g.a0) while (x > 0 && path[x - 1] !== "/") x = path.indexOf(pt, x + 1);
      if (k === g.parts.length - 1 && g.a1) {
        const y = path.length - pt.length;
        x =
          y >= at && path.startsWith(pt, y) && (k || !g.a0 || y === 0 || path[y - 1] === "/")
            ? y
            : -1;
      }
      if (x < 0) return false;
      at = x + pt.length;
    }
  }
  return true;
}

export function dirPath(ix: Index, d: number, orig: boolean): string {
  const s = orig && ix.dirStrO ? ix.dirStrO : ix.dirStr;
  return s.slice(ix.dirOff[d], ix.dirOff[d + 1] - 1);
}

function name(ix: Index, f: number, orig: boolean): string {
  const [p, po, base] = ix.piece((f / ix.PF) | 0);
  return (orig && po ? po : p).slice(ix.nameOff[f] - base, ix.nameOff[f + 1] - base - 1);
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
