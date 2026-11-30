// Build side of the extension system (src/core/ext/): reads every src/extensions/<id>/manifest.ts
// and every game, shared/games/<id>/game.ts (an extension with contributes.game), checks them
// (manifest-check.ts), and turns the set into the tables core, the runtime and the boot script use
// (a game's own tables are tooling/extensions/games.ts's).
//   virtual:cd-ext       core: the compiled triggers, commands, keys and chunk loaders (on every
//                        page, keep it small)
//   virtual:cd-ext-meta  runtime chunk: contributions, hook triggers, defaults
//   virtual:cd-ext-info  settings: names and descriptions
//   __EXT__              boot script: which are off by default, which can't be turned off, the
//                        <html> classes and views that belong to one (dropped when it is off)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { transformWithEsbuild } from "vite";
import type { Game } from "../../../../shared/games/types.ts";
import { GAMES } from "../../../../shared/tooling/games.ts";
import type { Condition, Manifest } from "../../src/core/ext/api";
import { compile } from "../../src/core/ext/conditions.ts";
import { PREFETCH_ONLY, TriggerKind } from "../../src/core/ext/trigger-kind.ts";
import { check } from "./manifest-check.ts";

/** the ids of the extension system's virtual modules (see the header) */
export const EXT_IDS = {
  core: "virtual:cd-ext",
  meta: "virtual:cd-ext-meta",
  info: "virtual:cd-ext-info",
};

/** every extension's manifest by id, the games' included */
export type Manifests = Map<string, Manifest>;

/** src/extensions/, where every extension but a game lives */
export function extensionsDir(src: string) {
  return join(src, "extensions");
}
/** the file an extension is declared in: a game's game.ts or a manifest.ts */
export const manifestFile = (src: string, id: string) => {
  const game = join(GAMES, id, "game.ts");
  return existsSync(game) ? game : join(extensionsDir(src), id, "manifest.ts");
};

// Settings lists a game as an extension: its English name (i18n/en.json) and this
const GAME_DESCRIPTION = "Its links in the nav, the game picker, the home tiles and the footer.";

/** an extension's code (index.ts or index.tsx), absolute; undefined for a game */
export const extensionIndex = (dir: string, id: string) =>
  ["index.tsx", "index.ts"].map((name) => join(dir, id, name)).find(existsSync);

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
  const englishFile = join(GAMES, id, "i18n/en.json");
  const name = existsSync(englishFile) && JSON.parse(readFileSync(englishFile, "utf8")).games?.[id];
  if (typeof name !== "string" || !name)
    throw new Error(`shared/games/${id}/i18n/en.json: no games.${id}`);
  return { name, description: GAME_DESCRIPTION, activate: [], contributes: { game } };
}

/** every extension, sorted by id: the folders of src/extensions/ with a manifest and the games;
 *  throws on one that breaks the rules */
export async function readManifests(src: string): Promise<Manifests> {
  const dir = extensionsDir(src);
  const games = readdirSync(GAMES).filter((id) => existsSync(join(GAMES, id, "game.ts")));
  const extensionIds = readdirSync(dir).filter((id) => existsSync(join(dir, id, "manifest.ts")));
  const out: Manifests = new Map();
  for (const id of [...games, ...extensionIds].sort()) {
    const isGame = games.includes(id);
    const where = isGame ? `shared/games/${id}/game.ts` : `src/extensions/${id}/manifest.ts`;
    // a leading digit too: the folder of a game is its root segment (/2xko/)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id))
      throw new Error(`${where}: the folder name is the id: a-z, 0-9 and -`);
    // the id is the extension's everywhere (its switch, its namespace, html.is-extension-off-<id>)
    if (isGame && existsSync(join(dir, id)))
      throw new Error(`${where}: src/extensions/${id}/ has the same id`);
    const data = await evaluate(where, manifestFile(src, id));
    const manifest = isGame ? gameManifest(id, data as Game) : (data as Manifest);
    if (!isGame && manifest.contributes?.game)
      throw new Error(`${where}: a game is a folder of shared/games/, not an extension`);
    check(where, manifest);
    if (!isGame && !extensionIndex(dir, id)) throw new Error(`${where}: no index.ts(x) next to it`);
    out.set(id, manifest);
  }
  return out;
}

const toSource = JSON.stringify;

/** a condition's row in core's table: [id, kind, predicate, argument?, command?] */
function row(id: string, condition: Condition, prefetch: boolean) {
  const testCode = compile(condition);
  // (C) alone when the test never reads the route: a few bytes per row, and core is on every page
  const predicate = testCode ? `(${/\br\./.test(testCode) ? "C,r" : "C"})=>${testCode}` : "0";
  const kind =
    (condition.press
      ? TriggerKind.press
      : condition.hover
        ? TriggerKind.hover
        : condition.focus
          ? TriggerKind.focus
          : condition.at === "idle"
            ? TriggerKind.idle
            : TriggerKind.now) + (prefetch ? PREFETCH_ONLY : 0);
  const argument = condition.press || condition.hover || condition.focus || condition.after || 0;
  // a state row's delay and a row's command are left off when there is none
  const cells = [toSource(id), String(kind), predicate];
  if (argument || condition.run) cells.push(toSource(argument));
  if (condition.run) cells.push(toSource(condition.run));
  return `[${cells.join(",")}]`;
}

/** virtual:cd-ext. `dir`: extensionsDir(); `loadFailMessages`: English load-failure messages by
 *  extension (en.json <id>.loadFail) */
export function coreModule(
  manifests: Manifests,
  dir: string,
  loadFailMessages: Record<string, string>,
) {
  const triggerRows: string[] = [];
  // each extension's chunk by id, so core needs no path-to-id map (a game has none)
  const chunkLoaders: string[] = [];
  const commands: Record<string, [string, number]> = {};
  const keyBindings: [string, string][] = [];
  for (const [id, manifest] of manifests) {
    const indexFile = extensionIndex(dir, id);
    if (indexFile) chunkLoaders.push(`${toSource(id)}:()=>import(${toSource(indexFile)})`);
    for (const condition of manifest.activate)
      if (!condition.hook) triggerRows.push(row(id, condition, false));
    for (const condition of manifest.prefetch || [])
      if (!condition.hook) triggerRows.push(row(id, condition, true));
    for (const command of manifest.contributes?.commands || []) {
      commands[command.id] = [id, command.input ? 1 : 0];
      for (const key of command.keys || []) keyBindings.push([key.toLowerCase(), command.id]);
    }
  }
  const loadFailures = Object.fromEntries(
    Object.entries(loadFailMessages).filter(([id]) => manifests.has(id)),
  );
  return `export const triggers=[${triggerRows.join(",")}];export const commands=${toSource(commands)};export const keyBindings=${toSource(keyBindings)};export const loadFailMessages=${toSource(loadFailures)};export const chunks={${chunkLoaders.join(",")}};`;
}

/** virtual:cd-ext-meta */
export function metaModule(manifests: Manifests) {
  const meta: Record<string, unknown> = {};
  for (const [id, manifest] of manifests)
    meta[id] = {
      isDefault: manifest.default !== false,
      isRequired: !!manifest.required,
      // a game's data is the build's (tooling/extensions/games.ts), not the runtime's
      contributes: Object.fromEntries(
        Object.entries(manifest.contributes || {}).filter(([key]) => key !== "game"),
      ),
      hooks: [...manifest.activate, ...(manifest.prefetch || [])]
        .filter((condition) => condition.hook)
        .map((condition) => condition.hook),
      ...(manifest.contributes?.game ? { isGame: 1 } : {}),
    };
  return `export default ${toSource(meta)};`;
}

/** virtual:cd-ext-info */
export function infoModule(manifests: Manifests) {
  const info: Record<string, [string, string]> = {};
  for (const [id, manifest] of manifests) info[id] = [manifest.name, manifest.description];
  return `export default ${toSource(info)};`;
}

/** __EXT__ for boot.ts */
export function bootDefine(manifests: Manifests) {
  const offByDefault: string[] = [];
  const required: string[] = [];
  const classOwners: Record<string, string> = {};
  const viewOwners: Record<string, string> = {};
  for (const [id, manifest] of manifests) {
    if (manifest.default === false) offByDefault.push(id);
    if (manifest.required) required.push(id);
    for (const className of manifest.contributes?.reserve || []) classOwners[className] = id;
    for (const condition of manifest.activate)
      if (typeof condition.view === "string" && condition.view) viewOwners[condition.view] = id;
  }
  return toSource({ offByDefault, required, classOwners, viewOwners });
}
