// Landing blocks under the hero, drawn from the digest in data.ts:
//   home (/)         recent updates across the games, archive facts, how links work
//   League's root    latest/ and pbe/, a patch picker by season, popular files, how links work
//   /lol/<channel>/  the channel rows, how links work and popular files for that channel
import "./land.css";
import { render } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { cap, type Digest, fetchDigest, KEY, read, TTL, when } from "./data";

const d = document;
const G = {
  lol: ["#22c3dd", "LoL"],
  tft: ["#a17bff", "TFT"],
  val: ["#ff4655", "VALORANT"],
} as const;
type GK = keyof typeof G;
const badge = (g: GK) =>
  d.querySelector<HTMLImageElement>(`#gpop [data-g=${g}] img`)?.src;
const major = (v: string) => +v.split(".")[0];
const Ic = ({ n, c = "i" }: { n: string; c?: string }) => (
  <svg class={c} aria-hidden="true">
    <use href={`#i-${n}`} />
  </svg>
);

/* ---------- recent updates (home) ---------- */
type Item = [number, string, string, string, GK];
function Feed({ g, CD }: { g: Digest; CD: CDGlobal }) {
  const f = CD.f;
  const it: Item[] = [];
  if (g.pt && g.pv)
    it.push([
      g.pt,
      "/lol/pbe/",
      f(t("land.fPbe"), { v: g.pv }),
      f(t("land.fPbeMeta"), { v: g.pv, b: g.pb || "?" }),
      "lol",
    ]);
  g.p.slice(0, 3).forEach(([v, ts], i) => {
    it.push(
      i === 0
        ? [
            g.lt || ts,
            "/lol/latest/",
            f(t("land.fLive"), { v }),
            `latest/ → ${v}`,
            "lol",
          ]
        : [
            ts,
            `/lol/${v}/`,
            f(t("land.fOld"), { v }),
            f(t("land.fOldMeta"), { v, next: g.p[i - 1][0] }),
            "lol",
          ],
    );
  });
  for (const k of ["tft", "val"] as const) {
    const x = g.x[k];
    if (x)
      it.push([
        x[1],
        `/${k}/latest/`,
        f(t("land.fLive"), { v: x[0] }),
        `${k}/latest/ → ${x[0]}`,
        k,
      ]);
  }
  it.sort((a, b) => b[0] - a[0]);
  return (
    <div class="feed">
      {it.slice(0, 6).map(([ts, href, title, sub, k]) => {
        const src = badge(k);
        return (
          <a class="fi" href={href} style={`--gc:${G[k][0]}`} key={href}>
            <time dateTime={new Date(ts).toISOString()}>
              {cap(when(ts, CD.lang))}
            </time>
            <span>
              <b>{title}</b>
              <span class="fm">{sub}</span>
            </span>
            <span class="gt">
              {src && <img class="gi" src={src} alt="" />}
              {G[k][1]}
            </span>
          </a>
        );
      })}
    </div>
  );
}

function Facts({ g, CD }: { g: Digest; CD: CDGlobal }) {
  const o = g.p[g.p.length - 1];
  const rows: [string, string][] = [
    [t("land.kept"), g.p.length.toLocaleString(CD.lang)],
  ];
  if (o) rows.push([t("land.oldest"), `${o[0]}, ${major(o[0]) + 2010}`]);
  if (g.lv && g.lt)
    rows.push([t("land.livePatch"), `${g.lv}, ${when(g.lt, CD.lang)}`]);
  if (g.pv) rows.push([cap(t("games.onPbe")), g.pv]);
  if (g.c) rows.push([t("land.checked"), cap(when(g.c, CD.lang))]);
  return (
    <dl class="facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- how links work ---------- */
function Links({ hub, ch }: { hub: boolean; ch: string }) {
  const p = (k: string, en: string) => (
    <>
      <code>{k}</code>
      <span>{t(en)}</span>
    </>
  );
  return (
    <div class="ga-a links">
      <div>
        <h2>{t("land.links")}</h2>
        <p class="lead">{t(hub ? "land.linksHub" : "land.linksLead")}</p>
        <div class="anat">
          {location.host}/<span class={hub ? "gm" : ""}>lol</span>/
          <span class="ch">{ch}</span>/<span class="ar">game</span>/<wbr />
          data/
          <wbr />
          characters/
          <wbr />
          ahri/
          <wbr />
          ahri.bin
        </div>
      </div>
      <div class="kv">
        {hub && p("lol/ tft/ val/", "land.gameSeg")}
        {p("latest/", "land.latest")}
        {p("pbe/", "land.pbe")}
        {p("16.23/", "land.patch")}
        {hub
          ? p("/json/", "land.jsonSeg")
          : [p("plugins/", "land.plugins"), p("game/", "land.game")]}
      </div>
    </div>
  );
}

/* ---------- popular files (League) ---------- */
const POP: [string, string, string][] = [
  [
    "plugins/rcp-be-lol-game-data/global/default/v1/champion-summary.json",
    "json",
    "default/v1",
  ],
  [
    "plugins/rcp-be-lol-game-data/global/default/v1/items.json",
    "json",
    "default/v1",
  ],
  [
    "plugins/rcp-be-lol-game-data/global/default/v1/perks.json",
    "json",
    "default/v1",
  ],
  [
    "plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/",
    "folder",
    "default/v1",
  ],
  ["cdragon/tft/en_us.json", "json", "cdragon/tft"],
  ["game/data/characters/ahri/ahri.bin", "bin", "characters/ahri"],
];
function Popular({ ch }: { ch: string }) {
  return (
    <div class="ga-c">
      <h2>{t("land.popular")}</h2>
      <div class="quick">
        {POP.map(([path, k, sub]) => (
          <a href={`/lol/${ch}/${path}`} key={path}>
            <Ic n={k} c={k === "folder" ? "i fo" : `i k-${k}`} />
            <span class="qn">{path.replace(/\/$/, "").split("/").pop()}</span>
            <span class="qp">{sub}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

/* ---------- League's root: pick a patch by season ---------- */
// One row in the Browse table: the seasons as a switch, then that season's patches, newest first.
// It takes the place of the "All patches" row, which on /lol/ would only link to itself.
function Patches({ g }: { g: Digest }) {
  const by = new Map<number, string[]>();
  for (const [v] of g.p) by.set(major(v), [...(by.get(major(v)) || []), v]);
  const [m, set] = useState(major(g.p[0][0]));
  const live = g.lv || g.p[0][0];
  return (
    <div class="pkrow">
      <span class="cn">
        <Ic n="layers" />
        {t("land.patchesRow")}
      </span>
      <div>
        <div class="yrs" role="group" aria-label={t("land.seasonPick")}>
          {[...by.keys()].map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={k === m}
              onClick={() => set(k)}
            >
              {k + 2010}
            </button>
          ))}
        </div>
        <div class="pvs">
          {(by.get(m) || []).map((v) => (
            <a
              class={v === live ? "num lv" : "num"}
              href={`/lol/${v}/`}
              key={v}
            >
              {v === live && <span class="dot" />}
              {v}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- /lol/<channel>/: the channel rows ---------- */
function Rows({ g, CD, ch }: { g: Digest; CD: CDGlobal; ch: string }) {
  const up = (ts?: number) =>
    ts ? CD.f(t("land.updated"), { ago: when(ts, CD.lang) }) : "";
  const row = (c: string, v: string | undefined, meta: string) => (
    <a class={c === ch ? "chrow on" : "chrow"} href={`/lol/${c}/`}>
      <span class="cn">
        <span class={c === "pbe" ? "dot pbe" : "dot"} />
        {c}
      </span>
      <span class="pv2 num">{v}</span>
      <span class="meta">{meta}</span>
      <Ic n="right" c="i go" />
    </a>
  );
  return (
    <div class="ga-b">
      <h2>{t("land.browse")}</h2>
      {row("latest", g.lv || g.p[0]?.[0], up(g.lt) || t("land.latestMeta"))}
      {row("pbe", g.pv, up(g.pt) || t("land.pbeMeta"))}
      {ch ? (
        <a class="chrow all" href="/lol/">
          <span class="cn">
            <Ic n="layers" />
            {t("list.root")}
          </span>
          <span class="pv2 num">{g.p.length}</span>
          <span class="meta">{t("land.allMeta")}</span>
          <Ic n="right" c="i go" />
        </a>
      ) : (
        <Patches g={g} />
      )}
    </div>
  );
}

function Land({ g, CD }: { g: Digest; CD: CDGlobal }) {
  if (CD.pt === "home")
    return (
      <div class="homegrid">
        <div class="ga-d">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
          <Feed g={g} CD={CD} />
        </div>
        <div class="ga-b">
          <h2>{t("land.archive")}</h2>
          <Facts g={g} CD={CD} />
        </div>
        <Links hub ch="latest" />
        <Popular ch="latest" />
      </div>
    );
  const ch = CD.seg[1] || "";
  return (
    <div class="homegrid">
      <Rows g={g} CD={CD} ch={ch} />
      <Links hub={false} ch={ch || "latest"} />
      <Popular ch={ch || "latest"} />
    </div>
  );
}

// the game cards above: League's patch count, and the versions while cd.ver has none yet
function fill(g: Digest) {
  for (const e of d.querySelectorAll<HTMLElement>("[data-n=lol]"))
    e.textContent = String(g.p.length);
  const v: Record<string, string | undefined> = {
    "lol/latest": g.lv || g.p[0]?.[0],
    "lol/pbe": g.pv,
    "tft/latest": g.x.tft?.[0],
    "val/latest": g.x.val?.[0],
  };
  for (const [k, x] of Object.entries(v))
    for (const e of d.querySelectorAll<HTMLElement>(`[data-ver="${k}"]`))
      if (x && !e.textContent) e.textContent = x;
}

export default async function mount({ CD }: IslandCtx) {
  const box = d.getElementById("land");
  if (!box) return;
  const draw = (g: Digest) => {
    render(<Land g={g} CD={CD} />, box);
    fill(g);
  };
  const g = read(CD);
  if (g) draw(g);
  if (g && Date.now() - g.at < TTL) return;
  try {
    const next = await fetchDigest();
    if (!next.p.length) throw new Error("no patch folders");
    CD.set(KEY, JSON.stringify(next));
    draw(next);
  } catch (e) {
    console.warn("[cd] land", e);
    // nothing cached and nothing fetched: drop the empty block
    if (!g) box.remove();
  }
}
