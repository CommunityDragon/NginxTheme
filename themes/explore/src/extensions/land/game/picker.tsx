// The main game's root, left: this season's patches as tiles, earlier seasons folded. League's
// alone (the main game's): a season is a major version, its year the major + 2010
import { MAIN } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { Digest } from "../digest";
import { Bar, bars, Ic } from "../ui";
import { major, when } from "../util";

/** about as many patches as this season has had: one every two weeks */
const season = () => {
  const n = new Date();
  const day = (+n - new Date(n.getFullYear(), 0, 1).getTime()) / 864e5;
  return Math.min(24, Math.max(1, Math.round(day / 14)));
};
function PickSk() {
  return (
    <section class="ga-b pick sk" aria-busy="true" aria-labelledby="pk">
      <header>
        <h2 id="pk">
          <span>
            <Bar />
          </span>
        </h2>
        <a class="pj" href={`/json/${MAIN}/`}>
          <Ic n="json" c="i sm" />
          JSON
        </a>
      </header>
      <div class="tiles">
        {bars(season(), (i) => (
          <span class="tile" key={i}>
            <b>
              <Bar />
            </b>
            <span>
              <Bar />
            </span>
          </span>
        ))}
      </div>
      <h3>{t("land.earlier")}</h3>
      {/* the seasons since 2017's (7.x), the first in League's root */}
      <ol class="tl">
        {bars(new Date().getFullYear() - 2017, (i) => (
          <li key={i}>
            <span class="ts">
              <Bar />
              <Bar />
              <Bar />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Picker({ g, CD }: { g?: Digest; CD: CDGlobal }) {
  if (!g) return <PickSk />;
  const cur = major(g.p[0][0]);
  const live = g.lv || g.p[0][0];
  const by = new Map<number, [string, number][]>();
  for (const e of g.p) by.set(major(e[0]), [...(by.get(major(e[0])) || []), e]);
  const now = by.get(cur) || [];
  by.delete(cur);
  return (
    <section class="ga-b pick" aria-labelledby="pk">
      <header>
        <h2 id="pk" class="in">
          {cur + 2010}
          <small>{CD.f(t("land.season"), { n: cur })}</small>
        </h2>
        <a class="pj" href={`/json/${MAIN}/`}>
          <Ic n="json" c="i sm" />
          JSON
        </a>
      </header>
      <div class="tiles">
        {now.map(([v, ts]) => (
          <a
            class={v === live ? "tile nw" : "tile"}
            href={`/${MAIN}/${v}/`}
            key={v}
          >
            <b class="num">{v}</b>
            <span>{when(ts, CD.lang)}</span>
          </a>
        ))}
      </div>
      {by.size > 0 && (
        <>
          <h3>{t("land.earlier")}</h3>
          <ol class="tl">
            {[...by].map(([m, es]) => (
              <li key={m}>
                <details>
                  <summary>
                    <b>{m + 2010}</b>
                    <span class="sn">{CD.f(t("land.season"), { n: m })}</span>
                    <span class="rg num">
                      {es[es.length - 1][0]} – {es[0][0]}
                    </span>
                    <span class="nn">{tn("land.patches", es.length)}</span>
                    <Ic n="down" c="i chev" />
                  </summary>
                  <div class="cg">
                    {es.map(([v]) => (
                      <a class="num" href={`/${MAIN}/${v}/`} key={v}>
                        {v}
                      </a>
                    ))}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
