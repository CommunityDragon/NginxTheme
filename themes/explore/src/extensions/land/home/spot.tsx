// The newest update as a spotlight on its game's art, and what an update's line shares with it:
// new champions, an export's counts, ghost text while they load

import GAMES, { MAIN } from "virtual:cd-games-land";
import type { ComponentChildren } from "preact";
import { t, tn } from "../../../core/i18n";
import { type Ch, type Ex, GD } from "../digest";
import { ago, art, gc, name, num, short, unit } from "./fmt";
import type { It } from "./items";

// "New  Ambessa  Mel"
export function Champs({ hl: [list, ch] }: { hl: [Ch[], string] }) {
  return (
    <span class="hl">
      <i>{t("land.newChamps")}</i>
      {list.map((c) => (
        <span key={c[0]}>
          <img
            src={`/${MAIN}/${ch}/${GD}/${c[2].replace(/^\/lol-game-data\/assets\//i, "").toLowerCase()}`}
            alt=""
            loading="lazy"
          />
          {c[1]}
        </span>
      ))}
    </span>
  );
}

export const exLine = (e: Ex | undefined) =>
  e?.f
    ? t("land.fCount", {
        f: tn("list.nFiles", e.f),
        i: tn("land.nImages", e.i || 0),
      })
    : "";
const size = (b: number, l: string) =>
  b > 1e9
    ? unit("gigabyte", l, "short", 1).format(b / 1e9)
    : unit("megabyte", l, "short", 1).format(b / 1e6);
// "21m53s" -> "22 min", "1h4m2s" -> "64 min"
const took = (s: string, l: string) => {
  const m = /(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(s) || [];
  const n = Math.max(
    1,
    Math.round((+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0)) / 60),
  );
  return unit("minute", l, "short").format(n);
};

/** what an export adds, as ghost text (a bar the size of the words) while home's data still loads
 *  after the early draw, so the spotlight's stats and an update's counts take their room already:
 *  about the game's export today (home.ghost.export) */
export const ghostEx = (k: string): Ex | undefined => GAMES[k].x;
export const ghost = (s: ComponentChildren) => (
  <span class="skt" aria-hidden="true">
    {s}
  </span>
);
const same = (s: string) => s;
export function Spot({ x, l, pend }: { x: It; l: string; pend?: boolean }) {
  const img = art(x.k);
  const g = !x.e?.f && pend && x.lv;
  const e = g ? ghostEx(x.k) : x.e;
  const w = g ? ghost : same;
  return (
    <a class="sp" href={x.href} style={gc(x.k)} data-g={x.k}>
      {img && <img class="art" src={img} alt="" />}
      <div>
        {/* one line: the game's name (also in the heading) gives way first, with an ellipsis */}
        <div class="k">
          <i />
          <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
          <span class="kn">{name(x.k)}</span>
          <span>&nbsp;·&nbsp;{ago(x.ts, l)}</span>
        </div>
        <h3>{t("land.spHead", { g: short(x.k), t: x.t })}</h3>
        <p>{x.s}</p>
        {e?.f ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <div class={g ? "st pend" : "st"} key={g ? "pend" : "st"}>
            <div>
              <b>{w(num(e.f, l))}</b>
              {w(tn("land.spFilesN", e.f))}
            </div>
            {!!e.b && (
              <div>
                <b>{w(size(e.b, l))}</b>
                {w(t("land.spBytes"))}
              </div>
            )}
            <div>
              <b>{w(num(e.i || 0, l))}</b>
              {w(tn("land.spImagesN", e.i || 0))}
            </div>
            {e.d && (
              <div>
                <b>{w(took(e.d, l))}</b>
                {w(t("land.spTook"))}
              </div>
            )}
          </div>
        ) : (
          !!x.hl?.[0].length && <Champs hl={x.hl} />
        )}
      </div>
      <span class="go">{t("land.spOpen")} →</span>
    </a>
  );
}
