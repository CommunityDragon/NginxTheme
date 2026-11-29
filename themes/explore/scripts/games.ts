// Build side of the games: the extensions whose manifest has contributes.game (src/core/ext/api.ts
// Game). Reads their strings and images and makes every per-game table from them:
//   expand()        the shell's %games%…%/games% lists (nav, picker, hero, home tiles, footer)
//   gameCss()       a stylesheet's __game__ tokens, before Vite reads it (scripts/theme/css.ts)
//   bootSource()    boot.ts's tables and its game code (__ART__, __GR__, __VIEW__, __CHAN__ …)
//   seoModule(), verModule(), landModule(), viewsModule()
//                                           virtual:cd-games-seo, -ver, -land, -views
//   withGames()     a language's dictionary with the games' i18n/<tag>.json merged in
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Game } from "../src/core/ext/api";
import { extDir, type Manifests } from "./ext.ts";

export const GAME_IDS = {
  seo: "virtual:cd-games-seo",
  ver: "virtual:cd-games-ver",
  land: "virtual:cd-games-land",
  views: "virtual:cd-games-views",
};

export interface G extends Game {
  id: string;
  /** src/extensions/<id>/ */
  dir: string;
  /** English: games.<id>, games.<id>Short, hero.<id> */
  name: string;
  short: string;
  hero: string;
  /** a language has its own name for it: the picker marks that one data-i */
  tr: boolean;
}

type Json = Record<string, unknown>;
const S = JSON.stringify;
const readJson = (f: string): Json => JSON.parse(readFileSync(f, "utf8"));
const leaves = (o: Json, p = "", out: Json = {}) => {
  for (const [k, v] of Object.entries(o))
    if (v && typeof v === "object") leaves(v as Json, `${p}${k}.`, out);
    else out[p + k] = v;
  return out;
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** every game, in home order (those without a tile last), then by id */
export function gameList(src: string, ms: Manifests): G[] {
  const tags = readdirSync(join(src, "i18n/locales"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
  const gs: G[] = [];
  for (const [id, m] of ms) {
    const g = m.contributes?.game;
    if (!g) continue;
    const dir = join(extDir(src), id);
    const bad = (msg: string): never => {
      throw new Error(`src/extensions/${id}/${msg}`);
    };
    // its own keys only, so two games (or a game and the main dictionary) never collide
    const own = new RegExp(
      `^(games\\.${esc(id)}([A-Z]\\w*)?|hero\\.${esc(id)})$`,
    );
    const ds: Record<string, Json> = {};
    const i18n = join(dir, "i18n");
    for (const f of existsSync(i18n) ? readdirSync(i18n) : []) {
      const tag = f.replace(/\.json$/, "");
      if (!f.endsWith(".json") || !tags.includes(tag))
        bad(`i18n/${f}: not a language of src/i18n/locales`);
      ds[tag] = leaves(readJson(join(i18n, f)));
      for (const k of Object.keys(ds[tag]))
        if (!own.test(k))
          bad(`i18n/${f}: ${k}: a game has games.${id}* and hero.${id}`);
    }
    const s = (k: string) => {
      const v = ds.en?.[k];
      return typeof v === "string" && v ? v : bad(`i18n/en.json: no ${k}`);
    };
    if (g.main && g.art)
      bad(
        "manifest.ts: the main game's pages have the site's hero art: no art",
      );
    if (!g.main && !g.art) bad("manifest.ts: contributes.game.art is needed");
    const { build, shape } = g.version || {};
    if (build && !/\((?!\?)/.test(build))
      bad("manifest.ts: version.build: a regex source, its group 1 the build");
    if (shape && !(shape.length === 2 && shape.every(Number.isInteger)))
      bad("manifest.ts: version.shape: [tiles, folded major versions]");
    for (const f of [
      "badge.webp",
      "card.webp",
      ...(g.home ? ["tile.webp"] : []),
      ...(g.art ? ["art.webp"] : []),
    ])
      if (!existsSync(join(dir, f))) bad(`${f}: missing`);
    const name = s(`games.${id}`);
    gs.push({
      ...g,
      id,
      dir,
      name,
      short: s(`games.${id}Short`),
      hero: s(`hero.${id}`),
      tr: Object.values(ds).some(
        (d) => !!d[`games.${id}`] && d[`games.${id}`] !== name,
      ),
    });
  }
  if (gs.filter((g) => g.main).length !== 1)
    throw new Error("contributes.game: exactly one game is the main one");
  const ord = (g: G) => (g.home ? g.home.order : Number.POSITIVE_INFINITY);
  return gs.sort((a, b) => ord(a) - ord(b) || (a.id < b.id ? -1 : 1));
}

const merge = (to: Json, from: Json, f: string, p = "") => {
  for (const [k, v] of Object.entries(from))
    if (v && typeof v === "object") {
      if (!(k in to)) to[k] = {};
      if (!to[k] || typeof to[k] !== "object")
        throw new Error(`${f}: ${p}${k} is a string in the main dictionary`);
      merge(to[k] as Json, v as Json, f, `${p}${k}.`);
    } else if (k in to) throw new Error(`${f}: ${p}${k} is already defined`);
    else to[k] = v;
};
/** a language's dictionary (src/i18n/locales/<tag>.json, parsed) with each game's i18n/<tag>.json
 *  merged in: the shell shows their names, so they block like the rest */
export function withGames(json: Json, tag: string, gs: G[]): Json {
  for (const g of gs) {
    const f = join(g.dir, "i18n", `${tag}.json`);
    if (existsSync(f)) merge(json, readJson(f), f);
  }
  return json;
}

const attr = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** the shell's game lists (shell/before.html says how they are written) */
export function expand(html: string, gs: G[]) {
  return html.replace(
    /%games(:home)?%([\s\S]*?)%\/games%/g,
    (_m, home: string | undefined, t: string) =>
      gs
        .filter((g) => !home || g.home)
        .map((g) => {
          const on: Record<string, boolean> = {
            versions: g.home !== false && !!g.home.versions,
            tr: g.tr,
          };
          const v: Record<string, string> = {
            g: g.id,
            name: g.name,
            short: g.short,
            abbr: g.abbr,
            hero: g.hero,
            color: g.color,
          };
          return t
            .replace(
              /\{([#^])(\w+)\}([\s\S]*?)\{\/\2\}/g,
              (_s, k: string, n: string, body: string) => {
                if (!(n in on)) throw new Error(`shell: unknown {${k}${n}}`);
                return on[n] === (k === "#") ? body : "";
              },
            )
            .replace(/(=?)\{(\w+)\}/g, (_s, eq: string, n: string) => {
              if (!(n in v)) throw new Error(`shell: unknown {${n}}`);
              const x = attr(v[n]);
              // an attribute value is quoted only when it has to be, as the shell writes them
              return eq && (!x || /[\s"'=<>`]/.test(x)) ? `="${x}"` : eq + x;
            });
        })
        .join(""),
  );
}

/** selector tokens: the games each stands for */
const SET: Record<string, (g: G) => boolean> = {
  game: () => true,
  main: (g) => !!g.main,
  other: (g) => !g.main,
  nopbe: (g) => !g.channels.includes("pbe"),
  set: (g) => !!g.popular[0]?.[1].some(([p]) => p.includes("{set}")),
};
/** value tokens */
const VAL: Record<string, (g: G) => string | undefined> = {
  color: (g) => g.color,
  shade: (g) => g.shade,
  phone: (g) => g.art?.phone,
  landh: (g) => `${g.landHeight.base}px`,
};
const TOK = /__([a-z]+)__/g;

/** [start, end) of each top-level item of a selector list s[from, to) */
function items(s: string, from: number, to: number) {
  const out: [number, number][] = [];
  let depth = 0;
  let q = "";
  let a = from;
  for (let i = from; i < to; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = "";
    } else if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && !depth) {
      out.push([a, i]);
      a = i + 1;
    }
  }
  out.push([a, to]);
  return out;
}
/** the parentheses around position at: [after "(", before ")"], or the whole selector */
function group(s: string, at: number): [number, number] {
  let depth = 0;
  let a = 0;
  for (let i = at - 1; i >= 0; i--)
    if (s[i] === ")") depth++;
    else if (s[i] === "(" && !depth--) {
      a = i + 1;
      break;
    }
  depth = 0;
  for (let i = at; i < s.length; i++)
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && !depth--) return [a, i];
  return [a, s.length];
}
const ids = (s: string, g: G) =>
  s.replace(TOK, (m, t: string) => (t in SET ? g.id : m));

/** a selector's set tokens: the list item around each, once per game of its set; null when a set
 *  is empty and its item was the only one */
function spread(sel: string, gs: G[]): string | null {
  for (let m = TOK.exec(sel); m; m = TOK.exec(sel)) {
    TOK.lastIndex = 0;
    const [ga, gb] = group(sel, m.index);
    const its = items(sel, ga, gb);
    const [a, b] = its.find(([a, b]) => a <= m.index && m.index < b) as [
      number,
      number,
    ];
    const it = sel.slice(a, b);
    const set = gs.filter(SET[m[1]]);
    let rep = set.map((g) => ids(it, g)).join(",");
    if (!set.length) {
      if (its.length === 1) return null;
      // and the comma next to it
      rep = "";
      if (b < gb) sel = sel.slice(0, a) + sel.slice(b + 1);
      else sel = sel.slice(0, a - 1) + sel.slice(b);
      continue;
    }
    sel = sel.slice(0, a) + rep + sel.slice(b);
  }
  TOK.lastIndex = 0;
  return sel;
}

function rule(sel: string, body: string, gs: G[]) {
  const toks = [...`${sel}{${body}}`.matchAll(TOK)].map((m) => m[1]);
  for (const t of toks)
    if (!(t in SET) && !(t in VAL)) throw new Error(`CSS: unknown __${t}__`);
  const vals = toks.filter((t) => t in VAL);
  if (!vals.length) {
    const s = spread(sel, gs);
    return s === null ? "" : `${s}{${body}}`;
  }
  // a value: one rule per game
  if (items(sel, 0, sel.length).length > 1)
    throw new Error(`CSS: a rule with a value token has one selector: ${sel}`);
  const t = toks.find((t) => t in SET);
  const set = gs.filter(t ? SET[t] : SET.main);
  const one = (g: G, lh?: number) => {
    const b = body.replace(TOK, (m, k: string) =>
      k === "landh" && lh ? `${lh}px` : k in VAL ? (VAL[k](g) as string) : m,
    );
    return `${ids(sel, g)}{${b}}`;
  };
  const has = set.filter((g) => vals.every((k) => VAL[k](g) !== undefined));
  let out = has.map((g) => one(g)).join("");
  // --landh: then each max-width step, widest first, the games that change there together
  if (vals.includes("landh")) {
    const ws = [
      ...new Set(
        has.flatMap((g) =>
          Object.keys(g.landHeight)
            .filter((k) => k !== "base")
            .map(Number),
        ),
      ),
    ].sort((a, b) => b - a);
    for (const w of ws)
      out += `@media (max-width:${w}px){${has
        .filter((g) => g.landHeight[w])
        .map((g) => one(g, g.landHeight[w]))
        .join("")}}`;
  }
  return out;
}

/** a stylesheet with its game tokens filled in, or null when it has none. In a selector, __game__
 *  is every game, __main__ the main one, __other__ every other, __nopbe__ those without a pbe
 *  channel and __set__ those whose popular files use {set}: the selector-list item around it is
 *  written once for each (`:is(.g-__other__)` -> `:is(.g-tft,.g-val)`; none: the item goes, and the
 *  rule with it when it was alone). A value, __color__, __shade__, __phone__ (art.phone) or __landh__
 *  (landHeight), makes it a rule per game of its selector's set (the main game when it names none)
 *  that has the value; __landh__ adds the max-width steps as @media rules right after them. */
export function gameCss(css: string, gs: G[]): string | null {
  if (!/__[a-z]+__/.test(css)) return null;
  return css
    .replace(/\/\*(?!!)[\s\S]*?\*\//g, "")
    .replace(/([^{}]*)\{([^{}]*)\}/g, (m, pre: string, body: string) => {
      if (!/__[a-z]+__/.test(m)) return m;
      // the selector: after an at-statement (@import …;) or a kept comment
      const c = pre.lastIndexOf("*/");
      const cut = Math.max(pre.lastIndexOf(";") + 1, c < 0 ? 0 : c + 2);
      const sel = pre.slice(cut);
      const lead = /^\s*/.exec(sel)?.[0] || "";
      return pre.slice(0, cut) + lead + rule(sel.trim(), body, gs);
    });
}

/** the images boot.ts needs (__IMG__): the site's hero art and each game's own */
export const bootImages = (gs: G[]) => [
  "hero",
  ...gs.filter((g) => g.art).map((g) => `art-${g.id}`),
];

/** a regex source as a literal (V8 escapes its "/") */
const re = (src: string) => `/${new RegExp(src).source}/`;
/** x is one of vs, as code */
const oneOf = (x: string, vs: string[]) =>
  !vs.length
    ? "false"
    : vs.length === 1
      ? `(${x} === ${S(vs[0])})`
      : `/^(${vs.map(esc).join("|")})$/.test(${x})`;

/** boot.ts with its game code written out (declare lines are left alone), in place so the
 *  minifier treats the tables as it would hand-written ones:
 *    __ART__, __COLOR__     {game: hero art position} (games with art), {game: accent colour}
 *    __MAIN__               the main game's id
 *    __GR__                 a regex matching a game root segment
 *    __VIEW_GAME__(r)       game root r has path views
 *    __VIEW__(r, f)         the view folder f (its path under r/<channel>/) opens, or ""
 *    __CHAN__(k)            k ("lol/pbe") is a channel other than latest */
export function bootSource(code: string, gs: G[]) {
  const vg = gs.filter((g) => g.views?.length);
  // a plain ^path$ is compared as a string: shorter, and what it was written as
  const test = (src: string, f: string) => {
    const m = /^\^([^\\^$.|?*+()[\]{}]*)\$$/.exec(src);
    return m ? `${f} === ${S(m[1])}` : `${re(src)}.test(${f})`;
  };
  const chain = (g: G, f: string) =>
    `${(g.views || []).map((v) => `${test(v.path, f)} ? ${S(v.view)} : `).join("")}""`;
  const chans = gs.flatMap((g) =>
    g.channels.filter((c) => c !== "latest").map((c) => `${g.id}/${c}`),
  );
  const art = Object.fromEntries(
    gs.filter((g) => g.art).map((g) => [g.id, g.art?.position]),
  );
  const color = Object.fromEntries(gs.map((g) => [g.id, g.color]));
  const main = S(gs.find((g) => g.main)?.id);
  return code
    .split("\n")
    .map((l) =>
      /^\s*declare\b/.test(l)
        ? l
        : l
            .replace(/\b__ART__\b/g, S(art))
            .replace(/\b__COLOR__\b/g, S(color))
            .replace(/\b__MAIN__\b/g, main)
            // any order matches the same; by id, last first, brotlis smallest in the boot script
            .replace(
              /\b__GR__\b/g,
              `/^(${gs
                .map((g) => esc(g.id))
                .sort()
                .reverse()
                .join("|")})$/`,
            )
            .replace(/\b__VIEW_GAME__\((\w+)\)/g, (_m, r: string) =>
              oneOf(
                r,
                vg.map((g) => g.id),
              ),
            )
            .replace(
              /\b__VIEW__\(\s*(\w+),\s*(\w+)\s*\)/g,
              (_m, r: string, f: string) =>
                `(${
                  vg.length === 1
                    ? chain(vg[0], f)
                    : `${vg.map((g) => `${r} === ${S(g.id)} ? (${chain(g, f)}) : `).join("")}""`
                })`,
            )
            .replace(
              /\b__CHAN__\(((?:[^()]|\([^()]*\))*)\)/g,
              (_m, x: string) => oneOf(x, chans),
            ),
    )
    .join("\n");
}

/** virtual:cd-games-views: a regex matching a folder that opens a path view, as its URL path
 *  (/<game>/<channel>/<path>/), for search's file links; never matches when no game has views */
export function viewsModule(gs: G[]) {
  const alt = gs
    .filter((g) => g.views?.length)
    .map(
      (g) =>
        `${esc(g.id)}/[^/]+/(?:${(g.views || []).map((v) => v.path.slice(1, -1)).join("|")})`,
    );
  return `export default ${alt.length ? re(`^/(?:${alt.join("|")})$`) : "/$^/"};`;
}

/** virtual:cd-games-seo: English names, for the tab titles */
export const seoModule = (gs: G[]) =>
  `export default ${S(Object.fromEntries(gs.map((g) => [g.id, g.name])))};`;

/** virtual:cd-games-ver: [game, channels, url, [field, regex?][], newest (0|1)][] */
export function verModule(gs: G[]) {
  // a read list several games share is written once (the minifier keeps each regex literal)
  const rs: string[] = [];
  const rows = gs.map((g) => {
    const r = `[${g.version.read
      .map((r) => `[${S(r.field)}${r.regex ? `,${re(r.regex)}` : ""}]`)
      .join(",")}]`;
    if (!rs.includes(r)) rs.push(r);
    return `[${S(g.id)},${S(g.channels)},${S(g.version.url)},r${rs.indexOf(r)},${g.version.newest ? 1 : 0}]`;
  });
  return `${rs.map((r, i) => `const r${i}=${r};`).join("")}export default [${rows.join(",")}];`;
}

/** virtual:cd-games-land: MAIN, OTHER (in home order) and {game: {c: {channel: [card art URL,
 *  position]}, p: popular, ...}}, the landing's per-game data (types.d.ts) */
export function landModule(gs: G[]) {
  const imp: string[] = [];
  const o = gs.map((g) => {
    const c: string[] = [];
    for (const f of readdirSync(g.dir).sort()) {
      const m = /^card(?:-([a-z]+))?\.webp$/.exec(f);
      if (!m) continue;
      const ch = m[1] || "latest";
      imp.push(`import c${imp.length} from ${S(join(g.dir, f))};`);
      c.push(`${S(ch)}:[c${imp.length - 1},${S(g.cards?.[ch] || "50% 50%")}]`);
    }
    const v = g.version;
    const gh = g.home ? g.home.ghost : undefined;
    const x = gh?.export;
    // what is left out takes the landing's default (api.ts Game)
    const f = [
      `c:{${c.join(",")}}`,
      `p:${S(g.popular)}`,
      `a:${S(g.color)}`,
      v.patch && `n:${re(v.patch)}`,
      v.build && `b:${re(v.build)}`,
      v.dated && `d:${S(v.dated)}`,
      v.shape && `s:${S(v.shape)}`,
      v.empty && "e:1",
      gh?.version && `v:${S(gh.version)}`,
      x &&
        `x:${S({ f: x.files, b: x.bytes, i: x.images, d: x.took, n: x.build })}`,
    ];
    return `${S(g.id)}:{${f.filter(Boolean).join(",")}}`;
  });
  const main = S(gs.find((g) => g.main)?.id);
  const other = S(gs.filter((g) => !g.main).map((g) => g.id));
  return `${imp.join("")}export const MAIN=${main};export const OTHER=${other};export default {${o.join(",")}};`;
}
