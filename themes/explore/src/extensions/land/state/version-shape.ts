// How a game's root lays out its export folders: which are tiles, which fold into a row, and
// whether the column is short enough for the popular folders to go under it
import GAMES from "virtual:cd-games-land";
import { read } from "./digest";
import { type Game, liveDir } from "./game";
import { major } from "./util";

/** a game's folders as its landing draws them: the live folder's major version and newer as tiles
 *  (TFT's pbe/ 19.1.0 above live 18.7.0), each earlier major version folded into one row (LoR's 0.x
 *  to 6.x, ~90 folders). pbe/'s folder is marked while it is not live, and a folder exported after a
 *  newer one (a backfill: TFT's 18.1.0 to 18.6.0, exported in November 2026) carries the export's
 *  date, not when it shipped: no date for it */
export function shape(x: Game) {
  const lv = liveDir(x, x.e)?.[0] || x.p[0]?.[0];
  const cur = lv ? major(lv) : 0;
  const by = new Map<number, [string, number][]>();
  for (const e of x.p)
    if (major(e[0]) < cur) by.set(major(e[0]), [...(by.get(major(e[0])) || []), e]);
  const pb = x.pt ? x.p.find(([v, ts]) => ts === x.pt && v !== lv)?.[0] : undefined;
  const nd = new Set<string>();
  let lo = Number.POSITIVE_INFINITY;
  for (const [v, ts] of x.p)
    if (v === pb) continue;
    else if (ts <= lo) lo = ts;
    else nd.add(v);
  return { lv, tiles: x.p.filter(([v]) => major(v) >= cur), by, pb, nd };
}
/** before a first fetch, the shape to draw ([tiles, folded rows]): what home last counted for the
 *  game, else its manifest's (version.shape), so the arrival moves nothing */
export const shapeGuess = (CD: CDGlobal, gm: string): [number, number] =>
  read(CD)?.y?.[gm]?.s || GAMES[gm].shape || [1, 0];
/** a short left column (up to four rows of tiles and folded rows): the popular folders go under it
 *  instead of leaving it empty beside a tall sidebar */
export const isFew = ([n, g]: [number, number]) => Math.ceil(n / 4) + g <= 4;
