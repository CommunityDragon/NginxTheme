// How results from the worker become what is on screen.
import type { Hit } from "../../../lib/search/index.ts";
import type { Out } from "../../../workers/search/protocol.ts";
import type { Res } from "../types.ts";

/** new rows a provisional update may put above rows already shown */
const MOVES = 3;
/** provisional results: rank order, the chosen row (pin) kept at its place, and at most `moves` new
 *  rows placed among the ones already shown; the rest wait below for the next update. The final
 *  results pass no limit: all in rank order, but the chosen row still stays where it is, so the
 *  list never jumps to wherever its real rank put it */
function settle(
  prev: Hit[],
  next: Hit[],
  pin: string,
  limit: number,
  moves = MOVES,
): Hit[] {
  const had = new Set(prev.map((x) => x.p));
  const out: Hit[] = [];
  const later: Hit[] = [];
  let fresh = 0;
  for (const x of next) {
    if (x.p === pin) continue;
    if (!had.has(x.p) && out.length < prev.length && fresh++ >= moves)
      later.push(x);
    else out.push(x);
  }
  const at = pin ? prev.findIndex((x) => x.p === pin) : -1;
  if (at >= 0) out.splice(Math.min(at, out.length), 0, prev[at]);
  return out.concat(later).slice(0, limit);
}

/** how many of the first rows changed place: new ones, plus the fewest that must move for the old
 *  ones to be in the new order (shifting down to make room does not count) */
function churn(prev: Hit[], next: Hit[], m: number): number {
  const was = new Map(prev.slice(0, m).map((x, i) => [x.p, i]));
  const seq: number[] = [];
  let fresh = 0;
  for (const x of next.slice(0, m)) {
    const i = was.get(x.p);
    if (i === undefined) fresh++;
    else seq.push(i);
  }
  // longest increasing run: the rows that can stay put
  const L: number[] = [];
  for (const v of seq) {
    let lo = 0;
    let hi = L.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (L[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    L[lo] = v;
  }
  return fresh + seq.length - L.length;
}

/** the question a result answers (what was sent) */
export interface Sent {
  q: string;
  sc: string;
  limit: number;
}

/** the next screen state for a worker result `msg`, given what is shown (`p`) and the row the user chose (`pin`) */
export function nextRes(
  p: Res | null,
  msg: Extract<Out, { t: "r" }>,
  s: Sent,
  pin: string,
): Res {
  const r = msg.res;
  const fin = r.done && (!r.partial || !!r.settled);
  const cnt = r.done && !r.partial;
  // the same question as on screen: same text, scope, and folder found (or not)
  const same =
    !!p &&
    p.q === s.q &&
    p.sc === s.sc &&
    p.found === msg.scope &&
    !p.wait &&
    !msg.wait;
  const n: Res = {
    items: r.items,
    // still counting: the number only goes up until it is exact
    total: same && !cnt && p ? Math.max(p.total, r.total) : r.total,
    fin,
    cnt,
    q: s.q,
    sc: s.sc,
    found: msg.scope,
    wait: msg.wait,
    re: p?.re,
  };
  if (same && p) {
    // still indexing or ranking: better matches take their place a few at a time
    if (!fin) n.items = settle(p.items, r.items, pin, s.limit);
    // final: rank order, the row the user is on stays put (until the next key)
    else if (pin) n.items = settle(p.items, r.items, pin, s.limit, Infinity);
    // most of what is on screen changed: one fade reads better than rows sliding everywhere
    const k = Math.min(p.items.length, 12);
    if (k && churn(p.items, n.items, k) * 2 > k) n.re = (p.re || 0) + 1;
  }
  return n;
}
