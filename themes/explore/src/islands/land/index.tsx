// Landing blocks under the hero, drawn from the digest in data.ts:
//   home (/)         every game's recent updates and next patch estimates (./home.tsx)
//   League's root    this season's patches as tiles and earlier seasons folded; beside them the
//   (/lol/)          channel cards, your pins and recent folders, an index of popular files
//   /lol/<channel>/  the channel rows, how links work and popular files for that channel
//   /tft/, /val/,    the export folders as tiles; beside them the live card,
//   /2xko/, /lor/    your pins and recent folders, an index of popular files for that game
import "./land.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t, tn } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { kind } from "../details/rows";
import xko from "./c-2xko.webp";
import live from "./c-live.webp";
import lor from "./c-lor.webp";
import pbe from "./c-pbe.webp";
import tft from "./c-tft.webp";
import tftPbe from "./c-tft-pbe.webp";
import val from "./c-val.webp";
import {
  build,
  type Digest,
  type Export,
  fetchDigest,
  fetchGame,
  type Game,
  gkey,
  KEY,
  liveDir,
  type Other,
  read,
  readGame,
  TTL,
  when,
} from "./data";
import { type GK, Home } from "./home";

const d = document;
const major = (v: string) => +v.split(".")[0];
const Ic = ({ n, c = "i" }: { n: string; c?: string }) => (
  <svg class={c} aria-hidden="true">
    <use href={`#i-${n}`} />
  </svg>
);

/* before a first digest (nothing cached): the blocks as they will be, with bars (.skl) where its
   values go, so the page keeps its shape and what arrives fades in over them (land.css, A2-n7) */
const Bar = () => <span class="skl" />;
const bars = (n: number, el: (i: number) => preact.JSX.Element) =>
  Array.from({ length: n }, (_, i) => el(i));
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
        <a class="pj" href="/json/lol/">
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

/* ---------- League's root, left: this season's patches as tiles, earlier seasons folded ---------- */
function Picker({ g, CD }: { g?: Digest; CD: CDGlobal }) {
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
                    <span class="nn">{tn("land.patches", es.length)}</span>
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
/** one of the visitor's own files: icon tile, name over its folder, and the patch it is in (the game's name too when it is not this page's game) */
function Own({ p, g }: { p: string; g: string }) {
  const dir = p.endsWith("/");
  const seg = dec(p)
    .replace(/^\/|\/$/g, "")
    .split("/");
  const [gm, ch] = seg;
  const n = seg.length > 1 ? seg[seg.length - 1] : seg[0] || "/";
  const at = seg.slice(2, -1).join("/");
  const k = dir ? "folder" : MASK[kind(n)] || "file";
  const m = `var(--i-${k}) center/contain no-repeat`;
  const v = seg.length > 2 ? (gm === g ? ch : `${gm} ${ch}`) : "";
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
  // this game's folders first, then the rest, newest first within each
  const top = (p: string) => p.split("/")[1] === CD.g;
  const rest = list(CD, "cd.recent").filter((p) => p !== location.pathname);
  const rec = [...rest.filter(top), ...rest.filter((p) => !top(p))].slice(0, 5);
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
            <Own p={p} g={CD.g} key={p} />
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
// [path, label when the file name alone is ambiguous: a land.c.* caption, or a shorter path]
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
      [`${AS}items/icons2d/`, "land.c.itemIcons"],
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
      [`${V1}cherry-augments.json`, "land.c.augments"],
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
      [`${V1}companions.json`, "land.c.legends"],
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
      [`${UI}icons/character/full_portraits/`, "land.c.portraits"],
      [`${UI}icons/character/kilfeed/`, "land.c.killfeed"],
      [`${UI}icons/character/minimap_thumbnails/`, "land.c.minimap"],
      [`${SC}characters/`, "land.c.agents"],
    ],
  ],
  [
    "land.gWeapons",
    [
      [`${SC}equippables/guns/`, "land.c.guns"],
      [`${SC}equippables/melee/`, "land.c.melee"],
      [`${SC}equippables/buddies/`, "land.c.buddies"],
      [`${SC}equippables/finishers/`, "land.c.finishers"],
    ],
  ],
  [
    "land.gProfile",
    [
      [`${SC}personalization/playercards/`, "land.c.cards"],
      [`${SC}personalization/sprays/`, "land.c.sprays"],
      [`${SC}personalization/levelborders/`, "land.c.borders"],
      [`${UI}competitive/competitivetiers/large/`, "land.c.ranks"],
      [`${SC}currencies/`, "land.c.currencies"],
    ],
  ],
  [
    "land.gModes",
    [
      [`${SC}maps/`, "land.c.maps"],
      [`${SC}gamemodes/`, "land.c.modes"],
    ],
  ],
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
      [`${LF}champions/`, "land.c.champions"],
      [`${LF}finishers/`, "land.c.finishers"],
      [`${LF}taunts/`, "land.c.taunts"],
      [`${LF}expressions/`, "land.c.expressions"],
    ],
  ],
  [
    "land.gStages",
    [
      [`${LF}stages/`, "land.c.stages"],
      [`${LF}rulesets/`, "land.c.rulesets"],
      [`${LF}teachingfights/`, "land.c.teaching"],
    ],
  ],
  [
    "land.gLooks",
    [
      [`${LF}avatars/`, "land.c.avatars"],
      [`${LF}store/`, "land.c.store"],
      [`${LF}themes/`, "land.c.themes"],
    ],
  ],
  [
    "land.gFiles",
    [
      ["lion/content/localization/", "land.c.localization"],
      ["cdragon/files.exported.txt"],
      ["cdragon/export.json"],
    ],
  ],
];
/** LoR's groups: its Unity asset library, a folder per kind of art */
const AL = "assets/assetlibrary/";
const INDEX_LOR: Groups = [
  [
    "land.gCards",
    [
      [`${AL}illustrations/assigned/`, "land.c.cardArt"],
      [`${AL}cardartatlas/`, "land.c.atlases"],
      [`${AL}champmoments/`, "land.c.levelUps"],
      [`${AL}spells/`, "land.c.spells"],
    ],
  ],
  [
    "land.gBoards",
    [
      [`${AL}playmats/`, "land.c.boards"],
      [`${AL}cardbacks/`, "land.c.cardBacks"],
      [`${AL}pets/`, "land.c.guardians"],
      [`${AL}emotes/`, "land.c.emotes"],
      [`${AL}playericons/`, "land.c.playerIcons"],
    ],
  ],
  [
    "land.gWorld",
    [
      [`${AL}worldmap/regions/`, "land.c.regions"],
      [`${AL}comics/`, "land.c.comics"],
      ["video/", "land.c.videos"],
    ],
  ],
  [
    "land.gFiles",
    [
      ["gameplaydata/localizedtext_en_us.json"],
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
      [`${GF}${set}/content/champions/`, "land.c.champions"],
      [`${GF}${set}/content/traits/`, "land.c.traits"],
      [`${GF}${set}/content/charms/`, "land.c.charms"],
      [`${GF}${set}/content/shared/`, "land.c.shared"],
    ],
  ],
  [
    "land.gCosmetics",
    [
      [`${GF}cosmeticloadoutmanifest/content/thumbnails/`, "land.c.thumbnails"],
      [`${GF}emote_summoner/content/`, "land.c.emotes"],
      [`${GF}profileicons/content/`, "land.c.profileIcons"],
      [GF, "land.c.features"],
    ],
  ],
  [
    "land.gUi",
    [
      [`${GF}ui_shared/content/textures/icons/`, "land.c.icons"],
      [`${GF}ui_shared/content/textures/raritygems/`, "land.c.rarity"],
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
  ph,
}: {
  CD: CDGlobal;
  gm?: GK;
  groups?: Groups;
  /** placeholders in the group headings ("Set {n}") */
  vars?: Record<string, string | number>;
  /** the first group as bars (TFT's set, before its folder is known) */
  ph?: boolean;
}) {
  return (
    <div class="idx">
      {groups.map(([g, l], i) =>
        ph && !i ? (
          <div class="ig sk" key="sk">
            <h3>
              <Bar />
            </h3>
            <div class="il">
              {bars(l.length, (j) => (
                <span class="ph" key={j}>
                  <Bar />
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div class="ig" key={g}>
            <h3>{CD.f(t(g), vars)}</h3>
            <div class="il">
              {l.map(([p, label]) => {
                const dir = p.endsWith("/");
                const n =
                  (label?.startsWith("land.") ? t(label) : label) ||
                  p.replace(/\/$/, "").split("/").pop() ||
                  p;
                const k = dir ? "folder" : MASK[kind(p)] || "file";
                const m = `var(--i-${k}) center/contain no-repeat`;
                const q = n.replace(/\.json$/, "");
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
                    <span class="qn" style={`--w:${q.length}`}>
                      {q}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        ),
      )}
    </div>
  );
}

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

function Side({ g, CD }: { g?: Digest; CD: CDGlobal }) {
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
        <Index CD={CD} />
      </section>
    </aside>
  );
}

/* ---------- the root of a game other than League (/tft/, /val/, /2xko/, /lor/): the export folders ---------- */
/** a game's folders as its landing draws them: the live folder's major version and newer as tiles
 *  (TFT's pbe/ 19.1.0 above live 18.7.0), each earlier major version folded into one row (LoR's 0.x
 *  to 6.x, ~90 folders). pbe/'s folder is marked while it is not live, and a folder exported after a
 *  newer one (a backfill: TFT's 18.1.0 to 18.6.0, exported in November 2026) carries the export's
 *  date, not when it shipped: no date for it */
function shape(x: Game) {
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
 *  game, else each game's shape when this was written, so the arrival moves nothing */
const SHAPE: Record<string, [number, number]> = {
  tft: [8, 0],
  val: [3, 0],
  "2xko": [11, 1],
  lor: [10, 7],
};
const shapeGuess = (CD: CDGlobal, gm: GK): [number, number] =>
  read(CD)?.y?.[gm as Other]?.s || SHAPE[gm] || [1, 0];
/** a short left column (up to four rows of tiles and folded rows): the popular folders go under it
 *  instead of leaving it empty beside a tall sidebar */
const isFew = ([n, g]: [number, number]) => Math.ceil(n / 4) + g <= 4;
function Earlier({ gm, by }: { gm: GK; by: Map<number, [string, number][]> }) {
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
function Versions({ x, gm, CD }: { x?: Game; gm: GK; CD: CDGlobal }) {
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
      <div
        class={
          (s ? s.tiles.every(([v]) => v.length <= 7) : gm !== "val")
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
// each game's own card art, from its export: a Blood Moon chibi store splash from TFT
// (t_chibi_bloodmoon_aatrox-2x-pc), the main menu background from VALORANT (ui_homepage_bg),
// and for TFT's pbe/ the Star Guardian Jinx chibi (t_chibi_starguardian_jinx-2x-pc). VALORANT
// has no PBE, so it gets no pbe card. 2XKO's ships no card art the exporter converts yet: Ahri
// from its attract-mode cinematic (2XKO_AttractMode_Cinematic_1080p_30fps_H264.mp4, at 0:41).
// LoR: the Infernal Pantheon card art (illustrations/assigned/05mt003in_pantheon_infernal); no PBE
const ART: Record<string, string> = { tft, val, "2xko": xko, lor };
const ART_PBE: Record<string, string> = { tft: tftPbe };
/** the game's popular folders: in the sidebar, or under a short row of versions (few) */
function GamePop({
  x,
  gm,
  CD,
  cls,
}: {
  x?: Game;
  gm: GK;
  CD: CDGlobal;
  cls: string;
}) {
  return (
    <section class={cls}>
      <h2>{t("land.popular")}</h2>
      {gm === "val" ? (
        <Index CD={CD} gm="val" groups={INDEX_VAL} />
      ) : gm === "2xko" ? (
        <Index CD={CD} gm="2xko" groups={INDEX_2XKO} />
      ) : gm === "lor" ? (
        <Index CD={CD} gm="lor" groups={INDEX_LOR} />
      ) : (
        <Tft x={x} CD={CD} />
      )}
    </section>
  );
}
function GameSide({
  x,
  gm,
  CD,
  few,
}: {
  x?: Game;
  gm: GK;
  CD: CDGlobal;
  few: boolean;
}) {
  const card = (c: "latest" | "pbe", e: Export | undefined, ts?: number) => {
    const [v, b] = build(e, (c === "latest" && x && liveDir(x, e)?.[0]) || "");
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
  // before a first fetch: its pbe card too where it has art for one (TFT)
  const hasPbe = (x ? !!(x.pt || x.pe) : true) && !!ART_PBE[gm];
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
function Tft({ x, CD }: { x?: Game; CD: CDGlobal }) {
  // before a first fetch: the set's group as bars (its folder isn't known yet)
  if (!x) return <Index CD={CD} gm="tft" groups={indexTft("")} ph />;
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

function Land({
  g,
  CD,
  wait,
  fin,
}: {
  g?: Digest;
  CD: CDGlobal;
  wait?: boolean;
  fin?: boolean;
}) {
  if (CD.pt === "home") return <Home g={g} CD={CD} wait={wait} fin={fin} />;
  return (
    <div class={fin ? "homegrid root fin" : "homegrid root"}>
      <Picker g={g} CD={CD} />
      <Side g={g} CD={CD} />
    </div>
  );
}

// the game tiles above: their versions while cd.ver has none yet
function fill(g: Digest) {
  const v: Record<string, string | undefined> = {
    "lol/latest": g.lv || g.p[0]?.[0],
    "lol/pbe": g.pv,
    "tft/latest": g.x.tft?.[0],
    "val/latest": g.x.val?.[0],
    "2xko/latest": g.x["2xko"]?.[0],
    "lor/latest": g.x.lor?.[0],
  };
  for (const [k, x] of Object.entries(v))
    for (const e of d.querySelectorAll<HTMLElement>(`[data-ver="${k}"]`))
      if (x && !e.textContent) e.textContent = x;
}

export default async function mount({ CD }: IslandCtx) {
  const box = d.getElementById("land");
  if (!box) return;
  const gm = CD.r as GK;
  if (gm === "tft" || gm === "val" || gm === "2xko" || gm === "lor") {
    // nothing cached: the landing with bars at once (A2-n7), what arrives fading in over them (.fin)
    let fin = false;
    // a short left column: the popular folders go under it (isFew). Before a fetch, as the skeleton
    // draws it, so the arrival moves nothing
    const draw = (x?: Game) => {
      const s = x && shape(x);
      const few = isFew(s ? [s.tiles.length, s.by.size] : shapeGuess(CD, gm));
      render(
        <div class={`homegrid root${few ? " few" : ""}${fin ? " fin" : ""}`}>
          <Versions x={x} gm={gm} CD={CD} />
          <GameSide x={x} gm={gm} CD={CD} few={few} />
          {few && <GamePop x={x} gm={gm} CD={CD} cls="ga-c s2" />}
        </div>,
        box,
      );
    };
    const x = readGame(CD, gm);
    fin = !x;
    draw(x || undefined);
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
  const onHome = CD.pt === "home";
  // without a usable cached digest: placeholders shaped like what comes right away (home: the feed
  // and the next-patch card, exd-06; League's pages: their blocks with bars, A2-n7), then what
  // arrives fades in over them
  let fin = false;
  const draw = (g: Digest, wait = false) => {
    render(<Land g={g} CD={CD} wait={wait} fin={fin} />, box);
    fill(g);
  };
  // a digest cached on a League page has no home data: home fetches its own
  const g = read(CD);
  const ok = g && (!onHome || g.hm);
  if (ok) draw(g);
  else {
    fin = true;
    render(onHome ? <Home CD={CD} /> : <Land CD={CD} fin />, box);
  }
  if (ok && Date.now() - g.at < TTL) return;
  try {
    const next = await fetchDigest(onHome, (b) => {
      if (!ok && b.p.length) draw(b, true);
    });
    if (!next.p.length) throw new Error("no patch folders");
    CD.set(KEY, JSON.stringify(next));
    draw(next);
  } catch (e) {
    console.warn("[cd] land", e);
    // a League page's digest still fills home's feed; with nothing cached and nothing fetched, drop
    // the block (and its placeholders) and bring the plain listing back
    if (g) {
      if (!ok) draw(g);
    } else {
      box.remove();
      d.documentElement.classList.remove("lroot");
    }
  }
}
