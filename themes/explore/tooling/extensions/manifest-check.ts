// manifests.ts's rules for a manifest.ts or game.ts: the fields it may have and what each must be.
import type { Game } from "../../../../shared/games/types.ts";
import type { Manifest } from "../../src/core/ext/api";
import { CONDITION_KEYS, STATE_FIELDS } from "../../src/core/ext/conditions.ts";

const TOP = new Set([
  "name",
  "description",
  "activate",
  "prefetch",
  "default",
  "required",
  "contributes",
]);
const CONTRIB = new Set(["reserve", "commands", "settings", "fileActions", "game"]);

/** throws on a manifest (or a game's, gameManifest) that breaks the rules */
export function check(where: string, m: Manifest) {
  const bad = (msg: string) => {
    throw new Error(`${where}: ${msg}`);
  };
  if (!m || typeof m !== "object") bad("no default export");
  for (const k of Object.keys(m)) if (!TOP.has(k)) bad(`unknown field ${k}`);
  if (typeof m.name !== "string" || !m.name) bad("name: a string");
  if (typeof m.description !== "string") bad("description: a string");
  if (!Array.isArray(m.activate)) bad("activate: a list of conditions");
  for (const c of [...m.activate, ...(m.prefetch || [])]) {
    for (const k of Object.keys(c)) if (!CONDITION_KEYS.has(k)) bad(`unknown condition field ${k}`);
    const n = ["press", "hover", "focus", "hook"].filter((k) => k in c).length;
    if (n > 1) bad("a condition has one interaction (press, hover, focus, hook)");
    if (c.run && !c.press) bad("run needs press");
    if (c.hook && STATE_FIELDS.some((k) => k in c)) bad("a hook condition takes no page state");
  }
  for (const k of Object.keys(m.contributes || {}))
    if (!CONTRIB.has(k)) bad(`unknown contribution ${k}`);
  for (const a of m.contributes?.fileActions || []) new RegExp(a.match);
  if (m.contributes?.game) checkGame(bad, m.contributes.game);
  if (m.required && m.default === false) bad("required and off by default");
}

const GAME = new Set([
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
function checkGame(bad: (msg: string) => never, g: Game) {
  const at = (k: string, msg: string) => bad(`${k}: ${msg}`);
  for (const k of Object.keys(g)) if (!GAME.has(k)) at(k, "unknown field");
  for (const k of ["color", "shade"] as const)
    if (!/^#[0-9a-f]{6}$/.test(g[k])) at(k, "a colour, #rrggbb");
  if (typeof g.abbr !== "string" || !g.abbr) at("abbr", "a string");
  if (
    !Array.isArray(g.channels) ||
    g.channels[0] !== "latest" ||
    g.channels.some((c) => !/^[a-z]+$/.test(c))
  )
    at("channels", 'a list of channel folders, "latest" first');
  if (g.home !== false && typeof g.home?.order !== "number") at("home", "{order} or false");
  const lh = g.landHeight;
  if (
    !lh ||
    typeof lh.base !== "number" ||
    Object.entries(lh).some(([k, v]) => (k !== "base" && !/^\d+$/.test(k)) || !(v > 0))
  )
    at("landHeight", "{base: px, <max-width>: px, ...}");
  if (!g.version?.url || !Array.isArray(g.version.read) || !g.version.read.length)
    at("version", "{url, read: [{field, regex?}, ...]}");
  for (const r of g.version.read) if (r.regex) new RegExp(r.regex);
  for (const v of g.views || []) {
    new RegExp(v.path);
    // anchored at both ends: search joins them into one regex (game-modules.ts viewsModule)
    if (!/^\^.*\/\$$/.test(v.path) || !/^\w+$/.test(v.view))
      at("views", '{path: "^<folder>/$", view}');
  }
  if (!Array.isArray(g.popular)) at("popular", "a list of groups");
  g.popular.forEach(([, l], i) => {
    if (i && l.some(([p]) => p.includes("{set}")))
      at("popular", "only the first group may use {set}");
  });
  if (g.art && typeof g.art.position !== "string") at("art", "{position, phone?}");
}
