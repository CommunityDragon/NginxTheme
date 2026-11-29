// Build side of the extension system (src/core/ext/): reads every src/extensions/<id>/manifest.ts
// and every game, shared/games/<id>/game.ts (an extension with contributes.game), checks them, and
// turns the set into the tables core, the runtime and the boot script use (a game's own tables are
// tooling/extensions/games.ts's).
//   virtual:cd-ext       core: the compiled triggers, commands, keys and chunk loaders (on every page,
//                        keep it small)
//   virtual:cd-ext-meta  runtime chunk: contributions, hook triggers, defaults
//   virtual:cd-ext-info  settings: names and descriptions
//   __EXT__              boot script: which are off by default, which can't be turned off, the
//                        <html> classes and views that belong to one (dropped when it is off)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild } from "vite";
import type { Game } from "../../../../shared/games/types.ts";
import type { Condition, Manifest } from "../../src/core/ext/api";
import { compile, KEYS, STATE } from "../../src/core/ext/conditions.ts";

export const EXT_IDS = {
  core: "virtual:cd-ext",
  meta: "virtual:cd-ext-meta",
  info: "virtual:cd-ext-info",
};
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
/** trigger kinds in core's table (host.ts); +8: prefetch only */
const KIND = { now: 0, idle: 1, press: 2, hover: 3, focus: 4 } as const;

export type Manifests = Map<string, Manifest>;

export function extDir(src: string) {
  return join(src, "extensions");
}
/** the games' folders: shared/games/<id>/ */
export const GAMES = fileURLToPath(new URL("../../../../shared/games/", import.meta.url));

/** the file an extension is declared in: a game's game.ts or a manifest.ts */
export const manifestFile = (src: string, id: string) => {
  const game = join(GAMES, id, "game.ts");
  return existsSync(game) ? game : join(extDir(src), id, "manifest.ts");
};

// Settings lists a game as an extension: its English name (i18n/en.json) and this
const GAME_DESCRIPTION = "Its links in the nav, the game picker, the home tiles and the footer.";

/** an extension's code (index.ts or index.tsx), absolute; undefined for a game */
export const extIndex = (dir: string, id: string) =>
  ["index.tsx", "index.ts"].map((f) => join(dir, id, f)).find(existsSync);

/** a manifest.ts or game.ts's default export; throws on code in it */
async function evaluate(where: string, file: string): Promise<unknown> {
  const { code } = await transformWithEsbuild(readFileSync(file, "utf8"), file, {
    loader: "ts",
    format: "esm",
  });
  if (/^\s*import\s/m.test(code))
    throw new Error(`${where}: a manifest is data; only \`import type\` is allowed`);
  return (await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`))
    .default;
}

/** a game as an extension: data only, no code, on by default */
function gameManifest(id: string, game: Game): Manifest {
  if (!game || typeof game !== "object")
    throw new Error(`shared/games/${id}/game.ts: no default export`);
  const en = join(GAMES, id, "i18n/en.json");
  const name = existsSync(en) && JSON.parse(readFileSync(en, "utf8")).games?.[id];
  if (typeof name !== "string" || !name)
    throw new Error(`shared/games/${id}/i18n/en.json: no games.${id}`);
  return { name, description: GAME_DESCRIPTION, activate: [], contributes: { game } };
}

/** every extension, sorted by id: the folders of src/extensions/ with a manifest and the games;
 *  throws on one that breaks the rules */
export async function readManifests(src: string): Promise<Manifests> {
  const dir = extDir(src);
  const games = readdirSync(GAMES).filter((id) => existsSync(join(GAMES, id, "game.ts")));
  const exts = readdirSync(dir).filter((id) => existsSync(join(dir, id, "manifest.ts")));
  const out: Manifests = new Map();
  for (const id of [...games, ...exts].sort()) {
    const game = games.includes(id);
    const where = game ? `shared/games/${id}/game.ts` : `src/extensions/${id}/manifest.ts`;
    // a leading digit too: the folder of a game is its root segment (/2xko/)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id))
      throw new Error(`${where}: the folder name is the id: a-z, 0-9 and -`);
    // the id is the extension's everywhere (its switch, its namespace, html.x-<id>)
    if (game && existsSync(join(dir, id)))
      throw new Error(`${where}: src/extensions/${id}/ has the same id`);
    const data = await evaluate(where, manifestFile(src, id));
    const m = game ? gameManifest(id, data as Game) : (data as Manifest);
    if (!game && m.contributes?.game)
      throw new Error(`${where}: a game is a folder of shared/games/, not an extension`);
    check(where, m);
    if (!game && !extIndex(dir, id)) throw new Error(`${where}: no index.ts(x) next to it`);
    out.set(id, m);
  }
  return out;
}

function check(where: string, m: Manifest) {
  const bad = (msg: string) => {
    throw new Error(`${where}: ${msg}`);
  };
  if (!m || typeof m !== "object") bad("no default export");
  for (const k of Object.keys(m)) if (!TOP.has(k)) bad(`unknown field ${k}`);
  if (typeof m.name !== "string" || !m.name) bad("name: a string");
  if (typeof m.description !== "string") bad("description: a string");
  if (!Array.isArray(m.activate)) bad("activate: a list of conditions");
  for (const c of [...m.activate, ...(m.prefetch || [])]) {
    for (const k of Object.keys(c)) if (!KEYS.has(k)) bad(`unknown condition field ${k}`);
    const n = ["press", "hover", "focus", "hook"].filter((k) => k in c).length;
    if (n > 1) bad("a condition has one interaction (press, hover, focus, hook)");
    if (c.run && !c.press) bad("run needs press");
    if (c.hook && STATE.some((k) => k in c)) bad("a hook condition takes no page state");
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
    // anchored at both ends: search joins them into one regex (games.ts viewsModule)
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

const S = JSON.stringify;

/** a condition's row in core's table: [id, kind, pred, arg?, cmd?] */
function row(id: string, c: Condition, prefetch: boolean) {
  const p = compile(c);
  // (C) alone when the test never reads the route: a few bytes per row, and core is on every page
  const pred = p ? `(${/\br\./.test(p) ? "C,r" : "C"})=>${p}` : "0";
  const kind =
    (c.press
      ? KIND.press
      : c.hover
        ? KIND.hover
        : c.focus
          ? KIND.focus
          : c.at === "idle"
            ? KIND.idle
            : KIND.now) + (prefetch ? 8 : 0);
  const arg = c.press || c.hover || c.focus || c.after || 0;
  // a state row's delay and a row's command are left off when there is none
  const t = [S(id), String(kind), pred];
  if (arg || c.run) t.push(S(arg));
  if (c.run) t.push(S(c.run));
  return `[${t.join(",")}]`;
}

/** virtual:cd-ext. `dir`: extDir(); `fail`: English load-failure messages by extension (en.json
 *  <id>.loadFail) */
export function coreModule(ms: Manifests, dir: string, fail: Record<string, string>) {
  const T: string[] = [];
  // each extension's chunk by id, so core needs no path-to-id map (a game has none)
  const L: string[] = [];
  const K: Record<string, [string, number]> = {};
  const Y: [string, string][] = [];
  for (const [id, m] of ms) {
    const f = extIndex(dir, id);
    if (f) L.push(`${S(id)}:()=>import(${S(f)})`);
    for (const c of m.activate) if (!c.hook) T.push(row(id, c, false));
    for (const c of m.prefetch || []) if (!c.hook) T.push(row(id, c, true));
    for (const c of m.contributes?.commands || []) {
      K[c.id] = [id, c.input ? 1 : 0];
      for (const k of c.keys || []) Y.push([k.toLowerCase(), c.id]);
    }
  }
  const F = Object.fromEntries(Object.entries(fail).filter(([id]) => ms.has(id)));
  return `export const T=[${T.join(",")}];export const K=${S(K)};export const Y=${S(Y)};export const F=${S(F)};export const L={${L.join(",")}};`;
}

/** virtual:cd-ext-meta */
export function metaModule(ms: Manifests) {
  const o: Record<string, unknown> = {};
  for (const [id, m] of ms)
    o[id] = {
      d: m.default !== false,
      q: !!m.required,
      // a game's data is the build's (tooling/extensions/games.ts), not the runtime's
      c: Object.fromEntries(Object.entries(m.contributes || {}).filter(([k]) => k !== "game")),
      h: [...m.activate, ...(m.prefetch || [])].filter((c) => c.hook).map((c) => c.hook),
      ...(m.contributes?.game ? { g: 1 } : {}),
    };
  return `export default ${S(o)};`;
}

/** virtual:cd-ext-info */
export function infoModule(ms: Manifests) {
  const o: Record<string, [string, string]> = {};
  for (const [id, m] of ms) o[id] = [m.name, m.description];
  return `export default ${S(o)};`;
}

/** __EXT__ for boot.ts */
export function bootDefine(ms: Manifests) {
  const d: string[] = [];
  const q: string[] = [];
  const r: Record<string, string> = {};
  const v: Record<string, string> = {};
  for (const [id, m] of ms) {
    if (m.default === false) d.push(id);
    if (m.required) q.push(id);
    for (const c of m.contributes?.reserve || []) r[c] = id;
    for (const c of m.activate) if (typeof c.view === "string" && c.view) v[c.view] = id;
  }
  return S({ d, q, r, v });
}
