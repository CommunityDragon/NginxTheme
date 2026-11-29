// The root of a game other than the main one (/tft/, /val/, ...), left: its export folders
import GAMES from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import { read } from "../digest";
import { Bar, bars, Ic } from "../ui";
import { major, when } from "../util";
import { type Game, liveDir } from "./data";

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
    if (major(e[0]) < cur)
      by.set(major(e[0]), [...(by.get(major(e[0])) || []), e]);
  const pb = x.pt
    ? x.p.find(([v, ts]) => ts === x.pt && v !== lv)?.[0]
    : undefined;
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
  read(CD)?.y?.[gm]?.s || GAMES[gm].s || [1, 0];
/** a short left column (up to four rows of tiles and folded rows): the popular folders go under it
 *  instead of leaving it empty beside a tall sidebar */
export const isFew = ([n, g]: [number, number]) => Math.ceil(n / 4) + g <= 4;
function Earlier({
  gm,
  by,
}: {
  gm: string;
  by: Map<number, [string, number][]>;
}) {
  return (
    <>
      <h3>{t("land.earlierV")}</h3>
      <ol class="tl">
        {[...by].map(([m, es]) => (
          <li key={m}>
            <details>
              <summary>
                <b class="num">{m}.x</b>
                <span class="rg num">
                  {es.length > 1
                    ? `${es[es.length - 1][0]} – ${es[0][0]}`
                    : es[0][0]}
                </span>
                <span class="nn">{tn("land.patches", es.length)}</span>
                <Ic n="down" c="i chev" />
              </summary>
              <div class="cg">
                {es.map(([v]) => (
                  <a class="num" href={`/${gm}/${v}/`} key={v}>
                    {v}
                  </a>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
export function Versions({
  x,
  gm,
  CD,
}: {
  x?: Game;
  gm: string;
  CD: CDGlobal;
}) {
  const [n, g] = x ? [0, 0] : shapeGuess(CD, gm);
  const s = x && shape(x);
  return (
    <section class="ga-b pick" aria-busy={!x} aria-labelledby="pk">
      <header>
        <h2 id="pk">{t("land.versions")}</h2>
        <a class="pj" href={`/json/${gm}/`}>
          <Ic n="json" c="i sm" />
          JSON
        </a>
      </header>
      {x && !x.p.length && <p class="chk">{t("land.noExport")}</p>}
      {/* narrow tiles while every name fits; before a fetch, unless its names end in a build */}
      <div
        class={
          (s ? s.tiles.every(([v]) => v.length <= 7) : !GAMES[gm].b)
            ? "tiles wide lean"
            : "tiles wide"
        }
      >
        {s
          ? s.tiles.map(([v, ts]) => (
              <a
                class={v === s.lv ? "tile nw" : "tile"}
                href={`/${gm}/${v}/`}
                key={v}
              >
                <b class="num">{v}</b>
                <span>
                  {s.nd.has(v)
                    ? t("land.noDate")
                    : v === s.pb
                      ? `PBE · ${when(ts, CD.lang)}`
                      : when(ts, CD.lang)}
                </span>
              </a>
            ))
          : bars(n, (i) => (
              <span class="tile sk" key={i}>
                <b>
                  <Bar />
                </b>
                <span>
                  <Bar />
                </span>
              </span>
            ))}
      </div>
      {s
        ? s.by.size > 0 && <Earlier gm={gm} by={s.by} />
        : g > 0 && (
            <>
              <h3>{t("land.earlierV")}</h3>
              <ol class="tl">
                {bars(g, (i) => (
                  <li key={i}>
                    <span class="ts">
                      <Bar />
                      <Bar />
                      <Bar />
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
    </section>
  );
}
