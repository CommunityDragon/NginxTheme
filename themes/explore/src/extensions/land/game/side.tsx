// A root's sidebar: its channel cards, the visitor's own files and (League's, or a game's beside a
// tall column of versions) the popular files
import GAMES from "virtual:cd-games-land";
import { t } from "../../../core/i18n";
import type { Digest } from "../digest";
import { Bar } from "../ui";
import { when } from "../util";
import { build, type Export, type Game, liveDir } from "./data";
import { Mine } from "./mine";
import { GamePop, Popular } from "./popular";

/** a channel card's version, build and "updated" line: bars before a first digest; a new element
 *  (its key) once each arrives, so it fades in (.in) */
function CardVals({
  CD,
  sk,
  v,
  b,
  ts,
  none = "…",
}: {
  CD: CDGlobal;
  sk: boolean;
  v?: string;
  b?: string;
  ts?: number;
  none?: string;
}) {
  return (
    <>
      <span class={sk ? "sv num" : "sv num in"} key={sk ? "s" : v ? "v" : "e"}>
        {sk ? <Bar /> : v || none}
        {b && <small>.{b}</small>}
      </span>
      <span class={sk ? "sm" : "sm in"} key={sk ? "s" : ts ? "v" : "e"}>
        {sk ? (
          <Bar />
        ) : ts ? (
          CD.f(t("land.updated"), { ago: when(ts, CD.lang) })
        ) : (
          ""
        )}
      </span>
    </>
  );
}

/** the updater's last check: its sentence at once (so it wraps as it will), the time in it a bar
 *  until the digest is in, then that time fading in (.in) */
function Checked({ c, CD }: { c?: number; CD: CDGlobal }) {
  const s = t("land.checkedAgo");
  const [pre, post] = s.split("{ago}");
  if (post === undefined) return <p class="chk">{c ? s : <Bar />}</p>;
  return (
    <p class="chk">
      {pre}
      {c ? <span class="in">{when(c, CD.lang)}</span> : <Bar />}
      {post}
    </p>
  );
}

export function Side({ g, CD }: { g?: Digest; CD: CDGlobal }) {
  const card = (
    c: "latest" | "pbe",
    v?: string,
    b?: string,
    r?: string,
    ts?: number,
  ) => (
    <a
      class="chc"
      href={`/${CD.g}/${c}/`}
      style={`--art:url(${GAMES[CD.g].c[c][0]});--ap:${GAMES[CD.g].c[c][1]}/cover`}
    >
      <span class="sc1">
        <span class={c === "pbe" ? "dot pbe" : "dot"} />
        <b>{c === "latest" ? t("games.live") : "PBE"}</b>
        <code>{c}/</code>
      </span>
      <CardVals CD={CD} sk={!g} v={v} b={b} ts={ts} />
      {(r || !g) && (
        <code class={r ? "br in" : "br"} key={r ? "v" : "s"}>
          {r || <Bar />}
        </code>
      )}
    </a>
  );
  return (
    <aside class="ga-a side">
      <h2>{t("home.channels")}</h2>
      <div class="chcs">
        {card("latest", g?.lv, g?.lb, g?.lr, g?.lt)}
        {card("pbe", g?.pv, g?.pb, g?.pr, g?.pt)}
      </div>
      {(!g || g.c) && <Checked c={g?.c} CD={CD} />}
      <Mine CD={CD} />
      <section class="s2">
        <h2>{t("land.popular")}</h2>
        <Popular CD={CD} gm={CD.g} />
      </section>
    </aside>
  );
}

export function GameSide({
  x,
  gm,
  CD,
  few,
}: {
  x?: Game;
  gm: string;
  CD: CDGlobal;
  few: boolean;
}) {
  const card = (c: "latest" | "pbe", e: Export | undefined, ts?: number) => {
    const [v, b] = build(e, (c === "latest" && x && liveDir(x, e)?.[0]) || "");
    const [art, ap] = GAMES[gm].c[c];
    return (
      <a
        class="chc"
        href={`/${gm}/${c}/`}
        style={`--art:url(${art});--ap:${ap}/cover`}
      >
        <span class="sc1">
          <span class={c === "pbe" ? "dot pbe" : "dot"} />
          <b>{c === "latest" ? t("games.live") : "PBE"}</b>
          <code>{c}/</code>
        </span>
        <CardVals
          CD={CD}
          sk={!x}
          v={v}
          b={b}
          ts={ts}
          none={x?.p.length ? "…" : t("land.notYet")}
        />
      </a>
    );
  };
  // before a first fetch: its pbe card too where it has art for one (card-pbe.webp)
  const hasPbe = (x ? !!(x.pt || x.pe) : true) && !!GAMES[gm].c.pbe;
  return (
    <aside class="ga-a side">
      <h2>{t("home.channels")}</h2>
      <div class="chcs">
        {card("latest", x?.e, x?.lt)}
        {hasPbe && card("pbe", x?.pe, x?.pt)}
      </div>
      {!hasPbe && <p class="chk">{t("land.liveOnly")}</p>}
      <Mine CD={CD} />
      {!few && <GamePop x={x} gm={gm} CD={CD} cls="s2" />}
    </aside>
  );
}
