// Landing blocks under the hero, drawn from the digest in data.ts:
//   home (/)         recent updates across the games, archive facts, how links work
//   League's root    this season's patches as tiles and earlier seasons folded; beside them the
//   (/lol/)          channel cards, your pins and recent folders, popular files, JSON endpoints
//   /lol/<channel>/  the channel rows, how links work and popular files for that channel
import "./land.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { kind } from "../details/rows";
import live from "./c-live.webp";
import pbe from "./c-pbe.webp";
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

/* ---------- League's root, left: this season's patches as tiles, earlier seasons folded ---------- */
function Picker({ g, CD }: { g: Digest; CD: CDGlobal }) {
  const cur = major(g.p[0][0]);
  const live = g.lv || g.p[0][0];
  const by = new Map<number, [string, number][]>();
  for (const e of g.p) by.set(major(e[0]), [...(by.get(major(e[0])) || []), e]);
  const now = by.get(cur) || [];
  by.delete(cur);
  return (
    <section class="ga-b pick" aria-labelledby="pk">
      <header>
        <h2 id="pk">
          {cur + 2010}
          <small>{CD.f(t("land.season"), { n: cur })}</small>
        </h2>
        <a class="pj" href="/json/lol/">
          <Ic n="json" c="i sm" />
          JSON
        </a>
      </header>
      <div class="tiles">
        {now.map(([v, ts]) => (
          <a
            class={v === live ? "tile nw" : "tile"}
            href={`/lol/${v}/`}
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
                    <span class="nn">
                      {CD.f(t("land.patches"), { n: es.length })}
                    </span>
                    <Ic n="down" c="i chev" />
                  </summary>
                  <div class="cg">
                    {es.map(([v]) => (
                      <a class="num" href={`/lol/${v}/`} key={v}>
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

/* ---------- League's root, sidebar: the channels, popular files, endpoints for scripts ---------- */
function Copy({ path }: { path: string }) {
  const [ok, set] = useState(false);
  return (
    <button
      type="button"
      class="cp"
      onClick={() =>
        navigator.clipboard
          ?.writeText(location.origin + path)
          .then(() => {
            set(true);
            setTimeout(() => set(false), 1500);
          })
          .catch(() => {})
      }
    >
      <Ic n="link" c="i sm" />
      {ok ? t("list.copied") : t("list.copy")}
    </button>
  );
}

/* the visitor's own pins (the details panel's Pin, cd.pins) and recently opened folders (cd.recent) */
const list = (CD: CDGlobal, k: string): string[] => {
  try {
    const l = JSON.parse(CD.get(k) || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
const MASK: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};
/** a file opens in its folder with the details panel on it; a folder opens itself */
const open = (p: string) => {
  const i = p.lastIndexOf("/") + 1;
  return p.endsWith("/") ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
};
function Path({ p }: { p: string }) {
  const dir = p.endsWith("/");
  const i = p.replace(/\/$/, "").lastIndexOf("/") + 1;
  const n = dec(p.slice(i).replace(/\/$/, "")) || "/";
  const k = MASK[kind(n)] || "file";
  const m = `var(--i-${k}) center/contain no-repeat`;
  return (
    <a href={open(p)} title={dec(p)}>
      {dir ? (
        <Ic n="folder" c="i fo" />
      ) : (
        <span
          class="i mk"
          style={`background:currentColor;-webkit-mask:${m};mask:${m}`}
          aria-hidden="true"
        />
      )}
      <span class="qn">{n}</span>
      <span class="qp">{dec(p.slice(1, i))}</span>
    </a>
  );
}
/** a row of tabs that reads as the section's heading; each tab can carry a count */
function Tabs({
  tabs,
  on,
  set,
  label,
}: {
  tabs: [string, number?][];
  on: number;
  set: (i: number) => void;
  label: string;
}) {
  return (
    <div class="tabs" role="tablist" aria-label={label}>
      {tabs.map(([name, n], i) => (
        <button
          type="button"
          role="tab"
          aria-selected={i === on}
          class={i === on ? "on" : ""}
          onClick={() => set(i)}
          key={name}
        >
          {name}
          {n ? <span class="ct num">{n}</span> : null}
        </button>
      ))}
    </div>
  );
}
function Mine({ CD }: { CD: CDGlobal }) {
  const [, bump] = useState(0);
  const [tab, setTab] = useState(-1);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    const s = (e: StorageEvent) =>
      (e.key === "cd.pins" || e.key === "cd.recent") && f();
    d.addEventListener("cd:pins", f);
    addEventListener("storage", s);
    return () => {
      d.removeEventListener("cd:pins", f);
      removeEventListener("storage", s);
    };
  }, []);
  const pins = list(CD, "cd.pins");
  const rec = list(CD, "cd.recent")
    .filter((p) => p !== location.pathname)
    .slice(0, 5);
  // until the visitor picks a tab: pins when there are any, otherwise what they opened
  const on = tab < 0 ? (pins.length || !rec.length ? 0 : 1) : tab;
  const l = on ? rec : pins;
  return (
    <section class="s2 mine">
      <Tabs
        label={t("land.yours")}
        tabs={[
          [t("pins.title"), pins.length],
          [t("land.opened"), rec.length],
        ]}
        on={on}
        set={setTab}
      />
      {l.length ? (
        <div class="quick" role="tabpanel">
          {l.map((p) => (
            <Path p={p} key={p} />
          ))}
        </div>
      ) : (
        <p class="none" role="tabpanel">
          {t(on ? "land.recentNone" : "land.pinsNone")}
        </p>
      )}
    </section>
  );
}

/* the files people come for, each shown with a piece of what is in it */
const LG = "/lol/latest/plugins/rcp-be-lol-game-data/global/default";
const CI = (n: number) => `${LG}/v1/champion-icons/${n}.png`;
const SHELF: [string, string, string[]][] = [
  [
    "land.sChamps",
    `${LG}/v1/champion-summary.json`,
    [CI(222), CI(157), CI(99)],
  ],
  [
    "land.sItems",
    `${LG}/v1/items.json`,
    [`${LG}/assets/items/icons2d/3031_marksman_t3_infinityedge.png`],
  ],
  [
    "land.sRunes",
    `${LG}/v1/perks.json`,
    [`${LG}/v1/perk-images/styles/precision/conqueror/conqueror.png`],
  ],
  [
    "land.sIcons",
    `${LG}/v1/profile-icons/`,
    [`${LG}/v1/profile-icons/3478.jpg`],
  ],
  ["land.sTft", "/lol/latest/cdragon/tft/en_us.json", ["tft"]],
  ["land.sAhri", "/lol/latest/game/data/characters/ahri/ahri.bin", [CI(103)]],
];
function Shelf() {
  return (
    <div class="shelf">
      {SHELF.map(([k, p, im]) => {
        const src = im.map((s) => (s === "tft" ? badge("tft") || "" : s));
        return (
          <a class="sf" href={open(p)} title={p} key={p}>
            <span class="art" style={`--im:url(${src[0]})`}>
              {src.map((s) => (
                <img
                  src={s}
                  alt=""
                  loading="lazy"
                  width={40}
                  height={40}
                  key={s}
                />
              ))}
            </span>
            <b>{t(k)}</b>
            <code>{p.replace(/\/$/, "").split("/").pop()}</code>
          </a>
        );
      })}
    </div>
  );
}

/* a JSON endpoint and the first lines of what it actually answers */
const API: [string, string, string][] = [
  ["land.apiT1", "/json/lol/", "land.apiPatches"],
  ["land.apiT2", "/lol/latest/content-metadata.json", "land.apiMeta"],
  ["land.apiT3", "/json/lol/latest/game/", "land.apiDir"],
];
const clip = (s: string) => (s.length > 64 ? `${s.slice(0, 63)}…` : s);
/** an object's keys, one per line at the given indent, the way a pretty-printer would show them */
const keys = (o: object, pad: string, max: number) => {
  const e = Object.entries(o);
  return e.slice(0, max).map(([k, v], x) => (
    <span class="jl" key={k}>
      {pad}
      <span class="jk">"{k}"</span>:{" "}
      {typeof v === "string" ? (
        <span class="js">"{clip(v)}"</span>
      ) : (
        <span class="jn">{clip(JSON.stringify(v))}</span>
      )}
      {x < e.length - 1 ? "," : ""}
      {"\n"}
    </span>
  ));
};
// a list shows its first entry in full and counts the rest; an object shows its first keys
function Peek({ j, CD }: { j: unknown; CD: CDGlobal }) {
  const more = (n: number, pad: string) =>
    n > 0 && (
      <span class="jc">
        {pad}
        {CD.f(t("land.apiMore"), { n: n.toLocaleString(CD.lang) })}
        {"\n"}
      </span>
    );
  if (Array.isArray(j))
    return (
      <>
        {"[\n"}
        {j.length > 0 && (
          <>
            {"  {\n"}
            {keys(j[0] as object, "    ", 6)}
            {j.length > 1 ? "  },\n" : "  }\n"}
          </>
        )}
        {more(j.length - 1, "  ")}
        {"]"}
      </>
    );
  const o = (j || {}) as object;
  return (
    <>
      {"{\n"}
      {keys(o, "  ", 5)}
      {more(Object.keys(o).length - 5, "  ")}
      {"}"}
    </>
  );
}
function Api({ CD }: { CD: CDGlobal }) {
  const [on, set] = useState(0);
  const [got, put] = useState<Record<string, unknown>>({});
  const [, path, k] = API[on];
  useEffect(() => {
    if (path in got) return;
    fetch(path)
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .catch(() => null)
      .then((j) => put((g) => ({ ...g, [path]: j })));
  }, [path]);
  const j = got[path];
  return (
    <section class="s2">
      <h2>{t("land.api")}</h2>
      <p class="lead">{t("land.apiLead")}</p>
      <Tabs
        label={t("land.api")}
        tabs={API.map(([n]) => [t(n)])}
        on={on}
        set={set}
      />
      <div class="con" role="tabpanel">
        <div class="get">
          <span class="vb">GET</span>
          <a href={path}>{path}</a>
          <Copy path={path} />
        </div>
        <pre aria-live="polite">
          {j === undefined ? (
            <span class="jc">…</span>
          ) : j === null ? (
            <span class="jc">{t("land.apiFail")}</span>
          ) : (
            <Peek j={j} CD={CD} />
          )}
        </pre>
      </div>
      <p class="cap">{t(k)}</p>
    </section>
  );
}

function Side({ g, CD }: { g: Digest; CD: CDGlobal }) {
  const card = (
    c: "latest" | "pbe",
    v?: string,
    b?: string,
    r?: string,
    ts?: number,
  ) => (
    <a
      class="chc"
      href={`/lol/${c}/`}
      style={`--art:url(${c === "pbe" ? pbe : live});--ay:${c === "pbe" ? "42%" : "22%"}`}
    >
      <span class="sc1">
        <span class={c === "pbe" ? "dot pbe" : "dot"} />
        <b>{c === "latest" ? t("games.live") : "PBE"}</b>
        <code>{c}/</code>
      </span>
      <span class="sv num">
        {v || "…"}
        {b && <small>.{b}</small>}
      </span>
      <span class="sm">
        {ts ? CD.f(t("land.updated"), { ago: when(ts, CD.lang) }) : ""}
      </span>
      {r && <code class="br">{r}</code>}
    </a>
  );
  return (
    <aside class="ga-a side">
      <h2>{t("home.channels")}</h2>
      <div class="chcs">
        {card("latest", g.lv, g.lb, g.lr, g.lt)}
        {card("pbe", g.pv, g.pb, g.pr, g.pt)}
      </div>
      {g.c && (
        <p class="chk">
          {CD.f(t("land.checkedAgo"), { ago: when(g.c, CD.lang) })}
        </p>
      )}
      <Mine CD={CD} />
      <section class="s2">
        <h2>{t("land.popular")}</h2>
        <Shelf />
      </section>
      <Api CD={CD} />
      {g.f.length > 0 && (
        <div class="also">
          <span>{t("land.other")}</span>
          {g.f.map((n) => (
            <a href={`/lol/${n}/`} key={n}>
              {n}/
            </a>
          ))}
        </div>
      )}
    </aside>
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
      <a class="chrow all" href="/lol/">
        <span class="cn">
          <Ic n="layers" />
          {t("list.root")}
        </span>
        <span class="pv2 num">{g.p.length}</span>
        <span class="meta">{t("land.allMeta")}</span>
        <Ic n="right" c="i go" />
      </a>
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
  if (!ch)
    return (
      <div class="homegrid root">
        <Picker g={g} CD={CD} />
        <Side g={g} CD={CD} />
      </div>
    );
  return (
    <div class="homegrid">
      <Rows g={g} CD={CD} ch={ch} />
      <Links hub={false} ch={ch} />
      <Popular ch={ch} />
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
