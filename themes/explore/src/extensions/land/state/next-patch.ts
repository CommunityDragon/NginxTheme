// When a game should patch next. The estimate only uses that game's own patch history: the gaps
// between its last KEEP patches, averaged with the newest gap weighing 1, the one before DECAY, then
// DECAY², ...
import GAMES from "virtual:cd-games-land";
import { DAY } from "./format";
import { cmp } from "./util";

const DECAY = 0.8;
export const KEEP = 20;
// fewer gaps than this are no pace yet (two gaps put VALORANT at "every ~8 days" and weeks late)
const MIN = 3;

export interface M {
  k: string;
  n: number;
  cur?: string;
  since?: number;
  nv?: string;
  avg?: number;
  sd?: number;
  next?: number;
  /** older patches without a release date exist: it is not the only one */
  und?: boolean;
  /** dated, but too few gaps yet for a pace */
  few?: boolean;
}
/** pb: the version on PBE, which is the next one when it is newer than the live patch */
export function model(
  k: string,
  ps: [string, number, ...unknown[]][],
  pb?: string,
  und?: boolean,
): M {
  if (!ps.length) return { k, n: 0 };
  const [cur, since] = ps[0];
  const m: M = {
    k,
    n: ps.length,
    cur,
    since,
    nv: pb && cmp(pb, cur) > 0 ? pb : cur.replace(/\d+$/, (x) => `${+x + 1}`),
    und,
  };
  const raw = ps
    .slice(1, KEEP + 1)
    .map(([, ts], i) => (ps[i][1] - ts) / DAY)
    .filter((v) => v > 0);
  // a gap over three times the usual is a hole in the history (versions not exported), not a pace
  const med = [...raw].sort((a, b) => a - b)[raw.length >> 1];
  const gaps = raw.filter((v) => v <= 3 * med).map((v, i) => [v, DECAY ** i] as const);
  if (gaps.length < MIN) return { ...m, few: gaps.length > 0 };
  const w = gaps.reduce((s, [, x]) => s + x, 0);
  const avg = gaps.reduce((s, [v, x]) => s + v * x, 0) / w;
  const sd = Math.sqrt(gaps.reduce((s, [v, x]) => s + x * (v - avg) ** 2, 0) / w);
  return { ...m, avg, sd, next: since + avg * DAY };
}

/** a game's patches whose dates are when they shipped (version.dated) */
export const dated = <T extends [string, ...unknown[]]>(k: string, ps: T[]) => {
  const d = GAMES[k].dated;
  return d ? ps.filter(([v]) => cmp(v, d) >= 0) : ps;
};
