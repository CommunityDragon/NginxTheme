// manifests.ts's rules for a manifest.ts or game.ts: the fields it may have and what each must be.
import type { Game } from "../../../../shared/games/types.ts";
import type { Manifest } from "../../src/core/ext/api";
import { CONDITION_KEYS, STATE_FIELDS } from "../../src/core/ext/conditions.ts";
import { PLACES } from "../../src/core/ext/places.ts";

const MANIFEST_FIELDS = new Set([
  "name",
  "description",
  "activate",
  "prefetch",
  "default",
  "required",
  "loadFail",
  "contributes",
  "api",
  "live",
]);
const CONTRIBUTION_FIELDS = new Set([
  "reserve",
  "commands",
  "settings",
  "fileActions",
  "game",
  "places",
]);
/** a built-in extension's ranks (run-time extensions take 500-899, store ones 900 and up) */
const BUILT_IN_RANKS = [0, 499];

/** throws on a manifest (or a game's, gameManifest) that breaks the rules */
export function check(where: string, manifest: Manifest) {
  const bad = (message: string) => {
    throw new Error(`${where}: ${message}`);
  };
  if (!manifest || typeof manifest !== "object") {
    bad("no default export");
  }
  checkPlainData(bad, manifest, "manifest");
  for (const field of Object.keys(manifest)) {
    if (!MANIFEST_FIELDS.has(field)) {
      bad(`unknown field ${field}`);
    }
  }
  if (typeof manifest.name !== "string" || !manifest.name) {
    bad("name: a string");
  }
  if (typeof manifest.description !== "string") {
    bad("description: a string");
  }
  if (manifest.loadFail != null && typeof manifest.loadFail !== "string") {
    bad("loadFail: a string");
  }
  if (manifest.api !== undefined && manifest.api !== 1) {
    bad("api: 1");
  }
  if (manifest.live !== undefined && typeof manifest.live !== "boolean") {
    bad("live: a boolean");
  }
  if (!Array.isArray(manifest.activate)) {
    bad("activate: a list of conditions");
  }
  checkConditions(bad, manifest);
  checkContributions(bad, manifest);
  if (manifest.required && manifest.default === false) {
    bad("required and off by default");
  }
}

/** activate's and prefetch's conditions */
function checkConditions(bad: (message: string) => never, manifest: Manifest) {
  for (const condition of [...manifest.activate, ...(manifest.prefetch || [])]) {
    for (const field of Object.keys(condition)) {
      if (!CONDITION_KEYS.has(field)) {
        bad(`unknown condition field ${field}`);
      }
    }
    const interactionCount = ["press", "hover", "focus", "hook"].filter(
      (field) => field in condition,
    ).length;
    if (interactionCount > 1) {
      bad("a condition has one interaction (press, hover, focus, hook)");
    }
    if (condition.run && !condition.press) {
      bad("run needs press");
    }
    if (condition.hook && STATE_FIELDS.some((field) => field in condition)) {
      bad("a hook condition takes no page state");
    }
  }
}

/** contributes: known fields, places that exist with a built-in rank, file actions' regexes, the
 *  game */
function checkContributions(bad: (message: string) => never, manifest: Manifest) {
  for (const field of Object.keys(manifest.contributes || {})) {
    if (!CONTRIBUTION_FIELDS.has(field)) {
      bad(`unknown contribution ${field}`);
    }
  }
  for (const [place, rank] of Object.entries(manifest.contributes?.places || {})) {
    if (!Object.hasOwn(PLACES, place)) {
      bad(`places: no place ${place} (src/core/ext/places.ts)`);
    }
    if (!Number.isInteger(rank) || rank < BUILT_IN_RANKS[0] || rank > BUILT_IN_RANKS[1]) {
      bad(`places.${place}: a whole rank, ${BUILT_IN_RANKS.join("-")}`);
    }
  }
  for (const action of manifest.contributes?.fileActions || []) {
    new RegExp(action.match);
  }
  if (manifest.contributes?.game) {
    checkGame(bad, manifest.contributes.game);
  }
}

/** a manifest is JSON-like data (strings, numbers, booleans, lists, plain objects), so a store
 *  extension's can be read without running it one day */
function checkPlainData(bad: (message: string) => never, value: unknown, path: string) {
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
    return;
  }
  const isList = Array.isArray(value);
  if (!isList && Object.getPrototypeOf(value) !== Object.prototype) {
    bad(`${path}: not plain data`);
  }
  for (const [key, item] of Object.entries(value as object)) {
    if (item !== undefined) {
      checkPlainData(bad, item, isList ? `${path}[${key}]` : `${path}.${key}`);
    }
  }
}

const GAME_FIELDS = new Set([
  "color",
  "shade",
  "abbr",
  "main",
  "art",
  "channels",
  "home",
  "landHeight",
  "version",
  "views",
  "popular",
  "cards",
]);
/** a game.ts (shared/games/types.ts Game): what the generated tables rely on */
function checkGame(bad: (message: string) => never, game: Game) {
  const badField = (field: string, message: string) => bad(`${field}: ${message}`);
  for (const field of Object.keys(game)) {
    if (!GAME_FIELDS.has(field)) {
      badField(field, "unknown field");
    }
  }
  for (const field of ["color", "shade"] as const) {
    if (!/^#[0-9a-f]{6}$/.test(game[field])) {
      badField(field, "a colour, #rrggbb");
    }
  }
  if (typeof game.abbr !== "string" || !game.abbr) {
    badField("abbr", "a string");
  }
  if (
    !Array.isArray(game.channels) ||
    game.channels[0] !== "latest" ||
    game.channels.some((channel) => !/^[a-z]+$/.test(channel))
  ) {
    badField("channels", 'a list of channel folders, "latest" first');
  }
  if (game.home !== false && typeof game.home?.order !== "number") {
    badField("home", "{order} or false");
  }
  const landHeight = game.landHeight;
  if (
    !landHeight ||
    typeof landHeight.base !== "number" ||
    Object.entries(landHeight).some(
      ([key, value]) => (key !== "base" && !/^\d+$/.test(key)) || !(value > 0),
    )
  ) {
    badField("landHeight", "{base: px, <max-width>: px, ...}");
  }
  if (!game.version?.url || !Array.isArray(game.version.read) || !game.version.read.length) {
    badField("version", "{url, read: [{field, regex?}, ...]}");
  }
  for (const readStep of game.version.read) {
    if (readStep.regex) {
      new RegExp(readStep.regex);
    }
  }
  for (const view of game.views || []) {
    new RegExp(view.path);
    // anchored at both ends: search joins them into one regex (game-modules.ts viewsModule)
    if (!/^\^.*\/\$$/.test(view.path) || !/^\w+$/.test(view.view)) {
      badField("views", '{path: "^<folder>/$", view}');
    }
  }
  if (!Array.isArray(game.popular)) {
    badField("popular", "a list of groups");
  }
  game.popular.forEach(([, entries], i) => {
    if (i && entries.some(([path]) => path.includes("{set}"))) {
      badField("popular", "only the first group may use {set}");
    }
  });
  if (game.art && typeof game.art.position !== "string") {
    badField("art", "{position, phone?}");
  }
}
