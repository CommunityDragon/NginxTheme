// Build side of the games: the folders of shared/games/ (shared/games/types.ts), which
// manifests.ts lists as extensions with contributes.game. Reads their strings and images and makes
// every per-game table from them:
//   expand()        the shell's %games%…%/games% lists (nav, picker, hero, home tiles, footer)
//   gameCss()       a stylesheet's __game__ tokens, before Vite reads it (tooling/plugin/css.ts;
//                   game-css.ts)
//   bootSource()    boot.ts's tables and its game code (__ART__, __GR__, __VIEW__, __CHAN__ …;
//                   game-boot.ts)
//   namesModule(), verModule(), landModule(), viewsModule()
//                                           virtual:cd-games-names, -ver, -land, -views
//                                           (game-modules.ts)
//   withGames()     a language's dictionary with the games' i18n/<tag>.json merged in
// gameList() reads the games (BuildGame[]) every one of them takes.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Game } from "../../../../shared/games/types.ts";
import { GAMES, inListOrder } from "../../../../shared/tooling/games.ts";
import { escapeRegex } from "./literals.ts";
import type { Manifests } from "./manifests.ts";

/** the ids of the per-game virtual modules (game-modules.ts writes them) */
export const GAME_IDS = {
  names: "virtual:cd-games-names",
  ver: "virtual:cd-games-ver",
  land: "virtual:cd-games-land",
  views: "virtual:cd-games-views",
};

/** a game as the build sees it: its game.ts, plus its folder and English names */
export interface BuildGame extends Game {
  id: string;
  /** shared/games/<id>/ */
  dir: string;
  /** English: games.<id>, games.<id>Short, hero.<id> */
  name: string;
  short: string;
  hero: string;
  /** a language has its own name for it: the picker marks that one data-i */
  isTranslated: boolean;
}

type Json = Record<string, unknown>;
const readJson = (file: string): Json => JSON.parse(readFileSync(file, "utf8"));
/** a nested object's leaves, under dotted keys ("a.b.c") */
const leaves = (object: Json, prefix = "", out: Json = {}) => {
  for (const [key, value] of Object.entries(object)) {
    if (value && typeof value === "object") {
      leaves(value as Json, `${prefix}${key}.`, out);
    } else {
      out[prefix + key] = value;
    }
  }
  return out;
};

/** every game, in home order (those without a tile last), then by id */
export function gameList(src: string, manifests: Manifests): BuildGame[] {
  const tags = readdirSync(join(src, "i18n/locales"))
    .filter((fileName) => fileName.endsWith(".json"))
    .map((fileName) => fileName.slice(0, -5));
  const games: BuildGame[] = [];
  for (const [id, manifest] of manifests) {
    const game = manifest.contributes?.game;
    if (!game) {
      continue;
    }
    const dir = join(GAMES, id);
    const bad = (message: string): never => {
      throw new Error(`shared/games/${id}/${message}`);
    };
    // its own keys only, so two games (or a game and the main dictionary) never collide
    const ownKey = new RegExp(
      `^(games\\.${escapeRegex(id)}([A-Z]\\w*)?|hero\\.${escapeRegex(id)})$`,
    );
    const dictionaries: Record<string, Json> = {};
    const i18n = join(dir, "i18n");
    for (const fileName of existsSync(i18n) ? readdirSync(i18n) : []) {
      const tag = fileName.replace(/\.json$/, "");
      if (!fileName.endsWith(".json") || !tags.includes(tag)) {
        bad(`i18n/${fileName}: not one of explore's languages (src/i18n/locales)`);
      }
      dictionaries[tag] = leaves(readJson(join(i18n, fileName)));
      for (const key of Object.keys(dictionaries[tag])) {
        if (!ownKey.test(key)) {
          bad(`i18n/${fileName}: ${key}: a game has games.${id}* and hero.${id}`);
        }
      }
    }
    const englishString = (key: string) => {
      const value = dictionaries.en?.[key];
      return typeof value === "string" && value ? value : bad(`i18n/en.json: no ${key}`);
    };
    if (game.main && game.art) {
      bad("game.ts: the main game's pages have the site's hero art: no art");
    }
    if (!game.main && !game.art) {
      bad("game.ts: art is needed");
    }
    const { build, shape } = game.version || {};
    if (build && !/\((?!\?)/.test(build)) {
      bad("game.ts: version.build: a regex source, its group 1 the build");
    }
    if (shape && !(shape.length === 2 && shape.every(Number.isInteger))) {
      bad("game.ts: version.shape: [tiles, folded major versions]");
    }
    for (const file of [
      "badge.webp",
      "card.webp",
      ...(game.home ? ["tile.webp"] : []),
      ...(game.art ? ["art.webp"] : []),
    ]) {
      if (!existsSync(join(dir, file))) {
        bad(`${file}: missing`);
      }
    }
    const name = englishString(`games.${id}`);
    games.push({
      ...game,
      id,
      dir,
      name,
      short: englishString(`games.${id}Short`),
      hero: englishString(`hero.${id}`),
      isTranslated: Object.values(dictionaries).some(
        (dictionary) => !!dictionary[`games.${id}`] && dictionary[`games.${id}`] !== name,
      ),
    });
  }
  if (games.filter((game) => game.main).length !== 1) {
    throw new Error("shared/games: exactly one game is the main one");
  }
  return inListOrder(games, (game) => game);
}

const merge = (to: Json, from: Json, file: string, prefix = "") => {
  for (const [key, value] of Object.entries(from)) {
    if (value && typeof value === "object") {
      if (!(key in to)) {
        to[key] = {};
      }
      if (!to[key] || typeof to[key] !== "object") {
        throw new Error(`${file}: ${prefix}${key} is a string in the main dictionary`);
      }
      merge(to[key] as Json, value as Json, file, `${prefix}${key}.`);
    } else if (key in to) {
      throw new Error(`${file}: ${prefix}${key} is already defined`);
    } else {
      to[key] = value;
    }
  }
};
/** a language's dictionary (src/i18n/locales/<tag>.json, parsed) with each game's i18n/<tag>.json
 *  merged in: the shell shows their names, so they block like the rest */
export function withGames(json: Json, tag: string, games: BuildGame[]): Json {
  for (const game of games) {
    const file = join(game.dir, "i18n", `${tag}.json`);
    if (existsSync(file)) {
      merge(json, readJson(file), file);
    }
  }
  return json;
}

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** the pages' game lists (pages/_layout.html says how they are written) */
export function expand(html: string, games: BuildGame[]) {
  return html.replace(
    /%games(:home)?%([\s\S]*?)%\/games%/g,
    (_m, home: string | undefined, template: string) =>
      games
        .filter((game) => !home || game.home)
        .map((game) => {
          const flags: Record<string, boolean> = {
            versions: game.home !== false && !!game.home.versions,
            tr: game.isTranslated,
          };
          const values: Record<string, string> = {
            g: game.id,
            name: game.name,
            short: game.short,
            abbr: game.abbr,
            hero: game.hero,
            color: game.color,
          };
          return template
            .replace(
              /\{([#^])(\w+)\}([\s\S]*?)\{\/\2\}/g,
              (_match, sign: string, flag: string, body: string) => {
                if (!(flag in flags)) {
                  throw new Error(`shell: unknown {${sign}${flag}}`);
                }
                return flags[flag] === (sign === "#") ? body : "";
              },
            )
            .replace(/(=?)\{(\w+)\}/g, (_match, equals: string, name: string) => {
              if (!(name in values)) {
                throw new Error(`shell: unknown {${name}}`);
              }
              const escaped = escapeAttribute(values[name]);
              // an attribute value is quoted only when it has to be, as the shell writes them
              return equals && (!escaped || /[\s"'=<>`]/.test(escaped))
                ? `="${escaped}"`
                : equals + escaped;
            });
        })
        .join(""),
  );
}

/** the images boot.ts needs (__IMG__): the site's hero art and each game's own */
export const bootImages = (games: BuildGame[]) => [
  "hero",
  ...games.filter((game) => game.art).map((game) => `art-${game.id}`),
];
