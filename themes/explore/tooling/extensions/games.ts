// Build side of the games: the folders of shared/games/ (shared/games/types.ts), which
// manifests.ts lists as extensions with contributes.game. Reads their strings and images and makes
// every per-game table from them:
//   expand()        the shell's %games%…%/games% lists (nav, picker, hero, home tiles, footer)
//   gameCss()       a stylesheet's __game__ tokens, before Vite reads it (tooling/plugin/css.ts;
//                   game-css.ts)
//   bootSource()    boot.ts's tables and its game code (__ART__, __GR__, __VIEW__, __CHAN__ …;
//                   game-boot.ts)
//   seoModule(), verModule(), landModule(), viewsModule()
//                                           virtual:cd-games-seo, -ver, -land, -views
//                                           (game-modules.ts)
//   withGames()     a language's dictionary with the games' i18n/<tag>.json merged in
// gameList() reads the games (G[]) every one of them takes.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Game } from "../../../../shared/games/types.ts";
import { GAMES, inListOrder } from "../../../../shared/tooling/games.ts";
import { esc } from "./literals.ts";
import type { Manifests } from "./manifests.ts";

export const GAME_IDS = {
  seo: "virtual:cd-games-seo",
  ver: "virtual:cd-games-ver",
  land: "virtual:cd-games-land",
  views: "virtual:cd-games-views",
};

export interface G extends Game {
  id: string;
  /** shared/games/<id>/ */
  dir: string;
  /** English: games.<id>, games.<id>Short, hero.<id> */
  name: string;
  short: string;
  hero: string;
  /** a language has its own name for it: the picker marks that one data-i */
  tr: boolean;
}

type Json = Record<string, unknown>;
const readJson = (f: string): Json => JSON.parse(readFileSync(f, "utf8"));
const leaves = (o: Json, p = "", out: Json = {}) => {
  for (const [k, v] of Object.entries(o))
    if (v && typeof v === "object") leaves(v as Json, `${p}${k}.`, out);
    else out[p + k] = v;
  return out;
};

/** every game, in home order (those without a tile last), then by id */
export function gameList(src: string, ms: Manifests): G[] {
  const tags = readdirSync(join(src, "i18n/locales"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
  const gs: G[] = [];
  for (const [id, m] of ms) {
    const g = m.contributes?.game;
    if (!g) continue;
    const dir = join(GAMES, id);
    const bad = (msg: string): never => {
      throw new Error(`shared/games/${id}/${msg}`);
    };
    // its own keys only, so two games (or a game and the main dictionary) never collide
    const own = new RegExp(`^(games\\.${esc(id)}([A-Z]\\w*)?|hero\\.${esc(id)})$`);
    const ds: Record<string, Json> = {};
    const i18n = join(dir, "i18n");
    for (const f of existsSync(i18n) ? readdirSync(i18n) : []) {
      const tag = f.replace(/\.json$/, "");
      if (!f.endsWith(".json") || !tags.includes(tag))
        bad(`i18n/${f}: not one of explore's languages (src/i18n/locales)`);
      ds[tag] = leaves(readJson(join(i18n, f)));
      for (const k of Object.keys(ds[tag]))
        if (!own.test(k)) bad(`i18n/${f}: ${k}: a game has games.${id}* and hero.${id}`);
    }
    const s = (k: string) => {
      const v = ds.en?.[k];
      return typeof v === "string" && v ? v : bad(`i18n/en.json: no ${k}`);
    };
    if (g.main && g.art) bad("game.ts: the main game's pages have the site's hero art: no art");
    if (!g.main && !g.art) bad("game.ts: art is needed");
    const { build, shape } = g.version || {};
    if (build && !/\((?!\?)/.test(build))
      bad("game.ts: version.build: a regex source, its group 1 the build");
    if (shape && !(shape.length === 2 && shape.every(Number.isInteger)))
      bad("game.ts: version.shape: [tiles, folded major versions]");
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
      tr: Object.values(ds).some((d) => !!d[`games.${id}`] && d[`games.${id}`] !== name),
    });
  }
  if (gs.filter((g) => g.main).length !== 1)
    throw new Error("shared/games: exactly one game is the main one");
  return inListOrder(gs, (g) => g);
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

const attr = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** the pages' game lists (pages/_layout.html says how they are written) */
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

/** the images boot.ts needs (__IMG__): the site's hero art and each game's own */
export const bootImages = (gs: G[]) => [
  "hero",
  ...gs.filter((g) => g.art).map((g) => `art-${g.id}`),
];
