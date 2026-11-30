// A game's patch list as home and its landing read it: one entry per patch, dated by its first
// folder, backfills set apart
import GAMES, { OTHER } from "virtual:cd-games-land";
import type { Digest, Hist, Pt } from "./digest";
import type { Vs } from "./game";
import { cmp } from "./util";

/** the patch a folder is a build of (its game's version.patch): "13.10.00.5893614" of 13.10, "18.7.0"
 *  of 18.7, "7.11.16" of 7.11 */
export const patchOf = (k: string, v: string) =>
  (GAMES[k].patchPattern || /^\d+\.\d+/).exec(v)?.[0] || v;
/** one entry per patch, at its first build; pbe/'s folder only once it is live too (a test build is
 *  not a patch yet). Going down the versions the dates must go back in time: a folder newer than a
 *  later patch's was exported after it (a backfill), so its date is not when it shipped */
function hist(k: string, o: Vs, lv?: string): Hist {
  const one = new Map<string, Pt>();
  let pb: Hist["pb"];
  for (const [v, ts] of o.p) {
    if (o.pt && ts === o.pt && v !== lv) {
      pb ??= [v, ts];
      continue;
    }
    const p = patchOf(k, v);
    const c = one.get(p);
    if (!c || ts < c[1]) one.set(p, [p, ts, v]);
  }
  const h: Pt[] = [];
  const u: Pt[] = [];
  let lo = Number.POSITIVE_INFINITY;
  for (const x of [...one.values()].sort((a, b) => cmp(b[0], a[0])))
    if (x[1] <= lo) {
      h.push(x);
      lo = x[1];
    } else u.push(x);
  const cur = +(lv || o.p[0][0]).split(".")[0];
  const old = new Set(o.p.map(([v]) => +v.split(".")[0]).filter((m) => m < cur));
  return {
    h,
    u,
    pb,
    n: o.p.length,
    s: [o.p.length - o.p.filter(([v]) => +v.split(".")[0] < cur).length, old.size],
  };
}
export const hists = (vs: Record<string, Vs>, x: Digest["x"]) => {
  const y: Digest["y"] = {};
  for (const k of OTHER) if (vs[k].p.length) y[k] = hist(k, vs[k], x[k]?.[0]);
  return y;
};
