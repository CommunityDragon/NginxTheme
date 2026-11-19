// Landing blocks under the hero, drawn from the digest in data.ts:
//   home (/)         recent updates across the games, archive facts, how links work
//   League's root    this season's patches as tiles and earlier seasons folded; beside them the
//   (/lol/)          channel cards, your pins and recent folders, an index of popular files
//   /lol/<channel>/  the channel rows, how links work and popular files for that channel
//   /tft/, /val/,    the export folders as tiles; beside them the live card,
//   /2xko/           your pins and recent folders, an index of popular files for that game
import "./land.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { kind } from "../details/rows";
import xko from "./c-2xko.webp";
import live from "./c-live.webp";
import pbe from "./c-pbe.webp";
import tft from "./c-tft.webp";
import tftPbe from "./c-tft-pbe.webp";
import val from "./c-val.webp";
import {
  build,
  cap,
  type Digest,
  type Export,
  fetchDigest,
  fetchGame,
  type Game,
  gkey,
  KEY,
  read,
  readGame,
  TTL,
  when,
} from "./data";

const d = document;
const G = {
  lol: ["#22c3dd", "LoL"],
  tft: ["#a17bff", "TFT"],
  val: ["#ff4655", "VALORANT"],
  "2xko": ["#c6f35e", "2XKO"],
} as const;
type GK = keyof typeof G;
const badge = (g: GK) =>
  d.querySelector<HTMLImageElement>(`#gpop [data-g="${g}"] img`)?.src;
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
  for (const k of ["tft", "val", "2xko"] as const) {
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
          <a
            class="fi"
            href={href}
            style={`--gc:${G[k][0]}`}
            data-g={k}
            key={href}
          >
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
        {hub && p("lol/ tft/ val/ 2xko/", "land.gameSeg")}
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

/* ---------- League's root, sidebar: the channels, your shortcuts, popular files ---------- */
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
/** one of the visitor's own files: icon tile, name over its folder, and the patch it is in */
function Own({ p }: { p: string }) {
  const dir = p.endsWith("/");
  const seg = dec(p)
    .replace(/^\/|\/$/g, "")
    .split("/");
  const [gm, ch] = seg;
  const n = seg.length > 1 ? seg[seg.length - 1] : seg[0] || "/";
  const at = seg.slice(2, -1).join("/");
  const k = dir ? "folder" : MASK[kind(n)] || "file";
  const m = `var(--i-${k}) center/contain no-repeat`;
  const v = seg.length > 2 ? (gm === "lol" ? ch : `${gm} ${ch}`) : "";
  return (
    <a class="own" href={open(p)} title={dec(p)}>
      <span class={dir ? "ot fo" : "ot"} aria-hidden="true">
        <span class="mk" style={`-webkit-mask:${m};mask:${m}`} />
      </span>
      <span class="oc">
        <span class="onm">{n}</span>
        <span class="op">{at || (seg.length > 1 ? gm : "")}</span>
      </span>
      {v && <span class={ch === "latest" ? "ov lt" : "ov"}>{v}</span>}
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
      <h2>{t("land.yours")}</h2>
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
        <div class="owns" role="tabpanel">
          {l.map((p) => (
            <Own p={p} key={p} />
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

/* the files people come for, grouped; paths are under <game>/latest/ unless they start with / */
const V1 = "plugins/rcp-be-lol-game-data/global/default/v1/";
const AS = "plugins/rcp-be-lol-game-data/global/default/assets/";
// [path, label when the file name alone is ambiguous]
type Groups = [string, ([string] | [string, string])[]][];
const INDEX: Groups = [
  [
    "land.gChamps",
    [
      [`${V1}champion-summary.json`],
      [`${V1}champions/`],
      [`${V1}skins.json`],
      [`${V1}skinlines.json`],
      [`${V1}champion-icons/`],
      [`${V1}champion-splashes/`],
      ["game/data/characters/", "data/characters"],
      ["game/assets/characters/", "assets/characters"],
    ],
  ],
  [
    "land.gItems",
    [
      [`${V1}items.json`],
      [`${AS}items/icons2d/`, "item icons"],
      [`${V1}perks.json`],
      [`${V1}perkstyles.json`],
      [`${V1}perk-images/`],
      [`${V1}summoner-spells.json`],
    ],
  ],
  [
    "land.gProfile",
    [
      [`${V1}profile-icons/`],
      [`${V1}summoner-icons.json`],
      [`${V1}summoner-emotes.json`],
      [`${V1}summoner-banners.json`],
      [`${V1}ward-skins.json`],
      [`${V1}challenges.json`],
      [`${V1}regalia.json`],
      [`${V1}loot.json`],
    ],
  ],
  [
    "land.gModes",
    [
      [`${V1}queues.json`],
      [`${V1}maps.json`],
      [`${V1}cherry-augments.json`, "arena augments"],
      ["cdragon/arena/en_us.json", "arena/en_us.json"],
    ],
  ],
  [
    "land.gTft",
    [
      ["cdragon/tft/en_us.json", "tft/en_us.json"],
      [`${V1}tftchampions.json`],
      [`${V1}tfttraits.json`],
      [`${V1}tftitems.json`],
      [`${V1}tftsets.json`],
      [`${V1}companions.json`, "little legends"],
    ],
  ],
  [
    "land.gText",
    [
      ["game/en_us/data/menu/en_us/lol.stringtable.json"],
      ["game/en_us/data/menu/en_us/tft.stringtable.json"],
      [`${V1}champion-choose-vo/`],
      ["cdragon/files.exported.txt"],
    ],
  ],
];
const SC = "shootergame/content/";
const UI = `${SC}ui/shared/`;
const INDEX_VAL: Groups = [
  [
    "land.gAgents",
    [
      [`${UI}icons/character/full_portraits/`, "portraits"],
      [`${UI}icons/character/kilfeed/`, "killfeed icons"],
      [`${UI}icons/character/minimap_thumbnails/`, "minimap icons"],
      [`${SC}characters/`],
    ],
  ],
  [
    "land.gWeapons",
    [
      [`${SC}equippables/guns/`, "guns"],
      [`${SC}equippables/melee/`, "melee"],
      [`${SC}equippables/buddies/`, "gun buddies"],
      [`${SC}equippables/finishers/`, "finishers"],
    ],
  ],
  [
    "land.gProfile",
    [
      [`${SC}personalization/playercards/`, "player cards"],
      [`${SC}personalization/sprays/`],
      [`${SC}personalization/levelborders/`, "level borders"],
      [`${UI}competitive/competitivetiers/large/`, "rank icons"],
      [`${SC}currencies/`],
    ],
  ],
  ["land.gModes", [[`${SC}maps/`], [`${SC}gamemodes/`]]],
  [
    "land.gFiles",
    [
      [`${SC}localization/game/en-us/game.json`, "en-us/game.json"],
      ["cdragon/files.exported.txt"],
      ["cdragon/export.json"],
    ],
  ],
];
/** 2XKO's groups: its Unreal project is Lion, every champion and stage is a game feature plugin */
const LF = "lion/plugins/gamefeatures/";
const INDEX_2XKO: Groups = [
  [
    "land.gFighters",
    [
      [`${LF}champions/`, "champions"],
      [`${LF}finishers/`, "finishers"],
      [`${LF}taunts/`, "taunts"],
      [`${LF}expressions/`, "expressions"],
    ],
  ],
  [
    "land.gStages",
    [
      [`${LF}stages/`, "stages"],
      [`${LF}rulesets/`, "rulesets"],
      [`${LF}teachingfights/`, "teaching fights"],
    ],
  ],
  [
    "land.gLooks",
    [
      [`${LF}avatars/`, "avatars"],
      [`${LF}store/`, "store"],
      [`${LF}themes/`, "menu themes"],
    ],
  ],
  [
    "land.gFiles",
    [
      ["lion/content/localization/", "localization"],
      ["cdragon/files.exported.txt"],
      ["cdragon/export.json"],
    ],
  ],
];
const GF = "tft/plugins/gamefeatures/";
/** TFT's groups; the current set's folder (set_18) is read from latest/ */
const indexTft = (set: string): Groups => [
  [
    "land.gSet",
    [
      [`${GF}${set}/content/champions/`, "champions"],
      [`${GF}${set}/content/traits/`, "traits"],
      [`${GF}${set}/content/charms/`, "charms"],
      [`${GF}${set}/content/shared/`, "shared"],
    ],
  ],
  [
    "land.gCosmetics",
    [
      [`${GF}cosmeticloadoutmanifest/content/thumbnails/`, "thumbnails"],
      [`${GF}emote_summoner/content/`, "emotes"],
      [`${GF}profileicons/content/`, "profile icons"],
      [GF, "every feature"],
    ],
  ],
  [
    "land.gUi",
    [
      [`${GF}ui_shared/content/textures/icons/`, "icons"],
      [`${GF}ui_shared/content/textures/raritygems/`, "rarity gems"],
    ],
  ],
  [
    "land.gLolTft",
    [
      ["/lol/latest/cdragon/tft/en_us.json", "tft/en_us.json"],
      [`/lol/latest/${V1}tftchampions.json`],
      [`/lol/latest/${V1}tfttraits.json`],
      [`/lol/latest/${V1}tftitems.json`],
    ],
  ],
  [
    "land.gFiles",
    [
      ["tft/content/localization/game/en-us/game.json", "en-us/game.json"],
      ["cdragon/files.exported.txt"],
      ["cdragon/export.json"],
    ],
  ],
];
function Index({
  CD,
  gm = "lol",
  groups = INDEX,
  vars = {},
}: {
  CD: CDGlobal;
  gm?: GK;
  groups?: Groups;
  /** placeholders in the group headings ("Set {n}") */
  vars?: Record<string, string | number>;
}) {
  return (
    <div class="idx">
      {groups.map(([g, l]) => (
        <div class="ig" key={g}>
          <h3>{CD.f(t(g), vars)}</h3>
          <div class="il">
            {l.map(([p, label]) => {
              const dir = p.endsWith("/");
              const n = label || p.replace(/\/$/, "").split("/").pop() || p;
              const k = dir ? "folder" : MASK[kind(p)] || "file";
              const m = `var(--i-${k}) center/contain no-repeat`;
              return (
                <a
                  href={open(p[0] === "/" ? p : `/${gm}/latest/${p}`)}
                  title={p}
                  key={p}
                >
                  <span
                    class={dir ? "i mk fo" : "i mk"}
                    style={`-webkit-mask:${m};mask:${m}`}
                    aria-hidden="true"
                  />
                  <span class="qn">{n.replace(/\.json$/, "")}</span>
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </div>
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
      style={`--art:url(${c === "pbe" ? pbe : live});--ap:50% ${c === "pbe" ? "42%" : "22%"}/cover`}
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
        <Index CD={CD} />
      </section>
    </aside>
  );
}

/* ---------- TFT's and VALORANT's root: the export folders ---------- */
function Versions({ x, gm, CD }: { x: Game; gm: GK; CD: CDGlobal }) {
  return (
    <section class="ga-b pick" aria-labelledby="pk">
      <header>
        <h2 id="pk">{t("land.versions")}</h2>
        <a class="pj" href={`/json/${gm}/`}>
          <Ic n="json" c="i sm" />
          JSON
        </a>
      </header>
      {!x.p.length && <p class="chk">{t("land.noExport")}</p>}
      <div class="tiles wide">
        {x.p.map(([v, ts], i) => (
          <a class={i ? "tile" : "tile nw"} href={`/${gm}/${v}/`} key={v}>
            <b class="num">{v}</b>
            <span>{when(ts, CD.lang)}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
// each game's own card art, from its export: a Blood Moon chibi store splash from TFT
// (t_chibi_bloodmoon_aatrox-2x-pc), the main menu background from VALORANT (ui_homepage_bg),
// and for TFT's pbe/ the Star Guardian Jinx chibi (t_chibi_starguardian_jinx-2x-pc). VALORANT
// has no PBE, so it gets no pbe card. 2XKO's ships no card art the exporter converts yet: Ahri
// from its attract-mode cinematic (2XKO_AttractMode_Cinematic_1080p_30fps_H264.mp4, at 0:41)
const ART: Record<string, string> = { tft, val, "2xko": xko };
const ART_PBE: Record<string, string> = { tft: tftPbe };
function GameSide({ x, gm, CD }: { x: Game; gm: GK; CD: CDGlobal }) {
  const card = (c: "latest" | "pbe", e: Export | undefined, ts?: number) => {
    const [v, b] = build(e, c === "pbe" ? "" : x.p[0]?.[0] || "");
    const art = c === "pbe" ? ART_PBE[gm] : ART[gm];
    return (
      <a
        class="chc"
        href={`/${gm}/${c}/`}
        style={`--art:url(${art});--ap:50% 50%/cover`}
      >
        <span class="sc1">
          <span class={c === "pbe" ? "dot pbe" : "dot"} />
          <b>{c === "latest" ? t("games.live") : "PBE"}</b>
          <code>{c}/</code>
        </span>
        <span class="sv num">
          {v || (x.p.length ? "…" : t("land.notYet"))}
          {b && <small>.{b}</small>}
        </span>
        <span class="sm">
          {ts ? CD.f(t("land.updated"), { ago: when(ts, CD.lang) }) : ""}
        </span>
      </a>
    );
  };
  const hasPbe = !!(x.pt || x.pe) && !!ART_PBE[gm];
  return (
    <aside class="ga-a side">
      <h2>{t("home.channels")}</h2>
      <div class="chcs">
        {card("latest", x.e, x.lt)}
        {hasPbe && card("pbe", x.pe, x.pt)}
      </div>
      {!hasPbe && <p class="chk">{t("land.liveOnly")}</p>}
      <Mine CD={CD} />
      <section class="s2">
        <h2>{t("land.popular")}</h2>
        {gm === "val" ? (
          <Index CD={CD} gm="val" groups={INDEX_VAL} />
        ) : gm === "2xko" ? (
          <Index CD={CD} gm="2xko" groups={INDEX_2XKO} />
        ) : (
          <Tft x={x} CD={CD} />
        )}
      </section>
    </aside>
  );
}
function Tft({ x, CD }: { x: Game; CD: CDGlobal }) {
  // the newest set folder in latest/ (set_18), or the TFT groups without it
  const set = x.f
    .map((n) => /^set_(\d+)$/.exec(n))
    .filter((m) => m)
    .sort((a, b) => +(b as string[])[1] - +(a as string[])[1])[0];
  const groups = indexTft(set ? set[0] : "");
  return (
    <Index
      CD={CD}
      gm="tft"
      groups={set ? groups : groups.slice(1)}
      vars={{ n: set ? set[1] : "" }}
    />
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
    "2xko/latest": g.x["2xko"]?.[0],
  };
  for (const [k, x] of Object.entries(v))
    for (const e of d.querySelectorAll<HTMLElement>(`[data-ver="${k}"]`))
      if (x && !e.textContent) e.textContent = x;
}

export default async function mount({ CD }: IslandCtx) {
  const box = d.getElementById("land");
  if (!box) return;
  const gm = CD.r as GK;
  if (gm === "tft" || gm === "val" || gm === "2xko") {
    const draw = (x: Game) =>
      render(
        <div class="homegrid root">
          <Versions x={x} gm={gm} CD={CD} />
          <GameSide x={x} gm={gm} CD={CD} />
        </div>,
        box,
      );
    const x = readGame(CD, gm);
    if (x) draw(x);
    if (x && Date.now() - x.at < TTL) return;
    try {
      const next = await fetchGame(gm);
      if (!next.p.length) throw new Error("no export folders");
      CD.set(gkey(gm), JSON.stringify(next));
      draw(next);
    } catch (e) {
      console.warn("[cd] land", e);
      if (x) return;
      // 2XKO before its first export: its landing anyway, the Live card waiting for one
      if (gm === "2xko") return draw({ v: 1, at: 0, p: [], f: [] });
      // nothing to show: drop the empty block and bring the plain listing back
      box.remove();
      d.documentElement.classList.remove("lroot");
    }
    return;
  }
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
    // nothing cached and nothing fetched: drop the empty block and bring the plain listing back
    if (!g) {
      box.remove();
      d.documentElement.classList.remove("lroot");
    }
  }
}
