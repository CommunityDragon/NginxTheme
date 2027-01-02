// manifests.ts's rules for a manifest.ts or game.ts: the fields it may have and what each must be.
import type { Game } from "../../../../shared/games/types.ts";
import type { FileAction, Manifest, PageRoute, PlaceUse, Start } from "../../src/api/types.ts";
import { STATE_FIELDS } from "../../src/core/ext/conditions.ts";
import { PLACES, TRIGGERS } from "../../src/core/ext/tables.ts";

type Bad = (message: string) => never;

const MANIFEST_FIELDS = new Set([
  "name",
  "description",
  "default",
  "required",
  "page",
  "start",
  "prefetch",
  "api",
  "contributes",
]);
const CONTRIBUTION_FIELDS = new Set([
  "places",
  "triggers",
  "routes",
  "commands",
  "settings",
  "fileActions",
  "folderActions",
  "library",
  "reserve",
  "provides",
  "game",
]);
const ROUTE_FIELDS = new Set([
  "path",
  "games",
  "view",
  "query",
  "thing",
  "first",
  "kinds",
  "folder",
  "match",
  "here",
  "hash",
]);
const LIBRARY_GROUPS = new Set(["play", "collect", "watch", "patches", "files"]);
const START_FIELDS = new Set(["when", "at", "after", "on"]);
const PLACE_USE_FIELDS = new Set(["after", "before", "stage", "class", "id", "tag"]);
/** the page state a Start's `when` may ask for; html and exists name the page's markup */
const MARKUP_FIELDS = ["html", "exists"];

/** throws on a manifest (or a game's, gameManifest) that breaks the rules */
export function check(where: string, manifest: Manifest) {
  const bad: Bad = (message) => {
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
  for (const field of ["default", "required"] as const) {
    if (manifest[field] !== undefined && typeof manifest[field] !== "boolean") {
      bad(`${field}: a boolean`);
    }
  }
  if (manifest.page !== undefined && manifest.page !== true) {
    bad("page: true, or left out");
  }
  if (manifest.api !== undefined && manifest.api !== 1) {
    bad("api: 1");
  }
  if (manifest.required && manifest.default === false) {
    bad("required and off by default");
  }
  // what names the page's own markup is for extensions that reach into it (page: true)
  const needsPage = (what: string) => {
    if (!manifest.page) {
      bad(`${what} names the page's markup: it needs page: true`);
    }
  };
  for (const field of ["start", "prefetch"] as const) {
    for (const start of ([] as Start[]).concat(manifest[field] ?? [])) {
      checkStart(bad, `${field}`, start, needsPage);
    }
  }
  checkContributions(bad, manifest, needsPage);
}

/** one Start: its fields, and its `when`'s */
function checkStart(bad: Bad, where: string, start: Start, needsPage: (what: string) => void) {
  if (!start || typeof start !== "object") {
    bad(`${where}: {when, at, after, on}`);
  }
  for (const field of Object.keys(start)) {
    if (!START_FIELDS.has(field)) {
      bad(`${where}: unknown field ${field}`);
    }
  }
  if (start.at !== undefined && start.at !== "now" && start.at !== "idle") {
    bad(`${where}.at: "now" or "idle"`);
  }
  if (start.after !== undefined && !(start.after >= 0)) {
    bad(`${where}.after: ms`);
  }
  if (start.on !== undefined && typeof start.on !== "string") {
    bad(`${where}.on: a hook's name`);
  }
  if (start.on !== undefined && start.when) {
    bad(`${where}: a start on a hook takes no when`);
  }
  for (const field of Object.keys(start.when || {})) {
    if (!(STATE_FIELDS as readonly string[]).includes(field)) {
      bad(`${where}.when: unknown field ${field}`);
    }
    if (MARKUP_FIELDS.includes(field)) {
      needsPage(`${where}.when.${field}`);
    }
  }
}

/** contributes: known fields, places and triggers that exist, commands, the game */
function checkContributions(bad: Bad, manifest: Manifest, needsPage: (what: string) => void) {
  const contributes = manifest.contributes || {};
  for (const field of Object.keys(contributes)) {
    if (!CONTRIBUTION_FIELDS.has(field)) {
      bad(`unknown contribution ${field}`);
    }
  }
  for (const [place, use] of Object.entries(contributes.places || {})) {
    checkPlace(bad, place, use, contributes, needsPage);
  }
  if (contributes.routes) {
    needsPage("routes");
    checkRoutes(bad, contributes.routes);
  }
  checkTriggersAndCommands(bad, contributes, needsPage);
  checkData(bad, contributes);
  if (contributes.reserve) {
    needsPage("reserve");
  }
  if (contributes.game) {
    checkGame(bad, contributes.game);
  }
}

/** contributes.routes: the address of each page, and how its view says the same */
function checkRoutes(bad: Bad, routes: PageRoute[]) {
  for (const route of routes) {
    for (const field of Object.keys(route)) {
      if (!ROUTE_FIELDS.has(field)) {
        bad(`routes ${route.path}: unknown field ${field}`);
      }
    }
    if (!/^[a-z][a-z\d-]*(?:\/[a-z\d-]+)*$/.test(route.path)) {
      bad(`routes ${route.path}.path: words with / between them, a-z, 0-9 and -`);
    }
    if (route.view !== undefined && !/^\w+$/.test(route.view)) {
      bad(`routes ${route.path}.view: a word`);
    }
    if (route.match !== undefined) {
      new RegExp(route.match);
    }
    if (route.thing && route.kinds) {
      bad(`routes ${route.path}: a thing, or kinds of them`);
    }
    if (route.folder?.includes("{thing}") && !route.first) {
      bad(`routes ${route.path}.first: which one shows when the address names none`);
    }
  }
}

/** contributes.triggers and commands: triggers that exist, each running one of its commands */
function checkTriggersAndCommands(
  bad: Bad,
  contributes: NonNullable<Manifest["contributes"]>,
  needsPage: (what: string) => void,
) {
  for (const [name, use] of Object.entries(contributes.triggers || {})) {
    if (!Object.hasOwn(TRIGGERS, name)) {
      bad(`triggers: no trigger ${name} (src/core/ext/tables.ts)`);
    }
    needsPage(`triggers.${name}`);
    if (use !== true && !contributes.commands?.[use?.run]) {
      bad(`triggers.${name}: true, or {run} with one of its own commands`);
    }
  }
  for (const [command, spec] of Object.entries(contributes.commands || {})) {
    const keys = spec.keys;
    if (
      keys !== undefined &&
      (!Array.isArray(keys) || keys.some((key) => typeof key !== "string"))
    ) {
      bad(`commands.${command}.keys: a list of keys`);
    }
    if (spec.input !== undefined && spec.input !== true) {
      bad(`commands.${command}.input: true, or left out`);
    }
  }
}

/** contributes.fileActions: a pattern that compiles, and flags that are true or left out */
function checkFileActions(bad: Bad, actions: FileAction[]) {
  for (const action of actions) {
    new RegExp(action.match);
    for (const field of ["folder", "isExtra"] as const) {
      if (action[field] !== undefined && action[field] !== true) {
        bad(`fileActions ${action.label}.${field}: true, or left out`);
      }
    }
    checkPreview(bad, `fileActions ${action.label}`, action);
  }
}

/** an action's preview: a height, and a link to one of the extension's own pages */
function checkPreview(
  bad: Bad,
  where: string,
  { preview, href }: { preview?: unknown; href: string },
) {
  if (preview === undefined) {
    return;
  }
  if (typeof preview !== "number" || !(preview > 0)) {
    bad(`${where}.preview: a height, px`);
  }
  if (!href.startsWith("#/")) {
    bad(`${where}.preview: its link is one of its own pages, "#/..."`);
  }
}

/** contributes.settings, fileActions, folderActions, library, reserve and provides: plain values of the right
 *  types */
function checkData(bad: Bad, contributes: NonNullable<Manifest["contributes"]>) {
  for (const [key, setting] of Object.entries(contributes.settings || {})) {
    if (!["boolean", "string", "number"].includes(setting.type)) {
      bad(`settings.${key}.type: boolean, string or number`);
    }
    if (typeof setting.default !== setting.type || typeof setting.label !== "string") {
      bad(`settings.${key}: {type, default of that type, label}`);
    }
  }
  checkFileActions(bad, contributes.fileActions || []);
  for (const { match, ...texts } of contributes.folderActions || []) {
    new RegExp(match);
    checkPreview(bad, `folderActions ${match}`, texts);
    for (const field of ["label", "en", "icon", "href"] as const) {
      if (typeof texts[field] !== "string") {
        bad(`folderActions ${match}.${field}: a string`);
      }
    }
  }
  for (const { match, group, order, links } of contributes.library || []) {
    new RegExp(match);
    if (!LIBRARY_GROUPS.has(group) || typeof order !== "number" || links.length === 0) {
      bad(`library ${match}: {match, group (${[...LIBRARY_GROUPS].join(", ")}), order, links}`);
    }
  }
  for (const field of ["reserve", "provides"] as const) {
    const names = contributes[field];
    if (
      names !== undefined &&
      (!Array.isArray(names) || names.some((name) => typeof name !== "string"))
    ) {
      bad(`${field}: a list of names`);
    }
  }
}

/** one of contributes.places: a place that exists, one the extension may use, and its options */
function checkPlace(
  bad: Bad,
  place: string,
  use: true | PlaceUse,
  contributes: NonNullable<Manifest["contributes"]>,
  needsPage: (what: string) => void,
) {
  const spec = PLACES[place as keyof typeof PLACES];
  if (!spec || !Object.hasOwn(PLACES, place)) {
    bad(`places: no place ${place} (src/core/ext/tables.ts)`);
  }
  if (!spec.public) {
    needsPage(`places.${place}`);
  }
  if (spec.for && !contributes.routes) {
    bad(`places.${place}: for the pages of an extension, which has contributes.routes`);
  }
  if (use === true) {
    return;
  }
  if (!use || typeof use !== "object") {
    bad(`places.${place}: true or {after, before, stage, class, id, tag}`);
  }
  for (const field of Object.keys(use)) {
    if (!PLACE_USE_FIELDS.has(field)) {
      bad(`places.${place}: unknown field ${field}`);
    }
  }
  if (use.stage !== undefined && use.stage !== "first" && use.stage !== "last") {
    bad(`places.${place}.stage: "first" or "last"`);
  }
  if (spec.kind === "owned" && (use.after || use.before || use.stage || use.id || use.tag)) {
    bad(`places.${place}: an owned place takes only a class`);
  }
}

/** a manifest is JSON-like data (strings, numbers, booleans, lists, plain objects), so a store
 *  extension's can be read without running it one day */
function checkPlainData(bad: Bad, value: unknown, path: string) {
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
  "popular",
  "cards",
]);
/** a game.ts (shared/games/types.ts Game): what the generated tables rely on */
function checkGame(bad: Bad, game: Game) {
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
