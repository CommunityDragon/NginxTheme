// Build side of the extension system (src/core/ext/): reads every src/extensions/<id>/manifest.ts
// and every game, shared/games/<id>/game.ts (an extension with contributes.game), and checks them
// (manifest-check.ts). Core gets the extensions compiled (src/core/ext/compile.ts) as the module
// virtual:cd-extensions, each with a loader for its code; the boot script gets what it needs before
// core runs (__EXT__: which are off by default, which can't be turned off, the <html> classes and
// views that belong to one, dropped when it is off). A game's own tables are games.ts's.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { transformWithEsbuild } from "vite";
import type { Game } from "../../../../shared/games/types.ts";
import { GAMES } from "../../../../shared/tooling/games.ts";
import type { Manifest } from "../../src/api/types.ts";
import { compile, viewsOf } from "../../src/core/ext/compile.ts";
import { check } from "./manifest-check.ts";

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

/** an extension's code (index.ts or index.tsx), absolute; undefined for a game */
export const extensionIndex = (dir: string, id: string) =>
  ["index.tsx", "index.ts"].map((name) => join(dir, id, name)).find(existsSync);

/** a manifest.ts or game.ts's default export; throws on code in it */
async function evaluate(where: string, file: string): Promise<unknown> {
  const { code } = await transformWithEsbuild(readFileSync(file, "utf8"), file, {
    loader: "ts",
    format: "esm",
  });
  if (/^\s*import\s/m.test(code)) {
    throw new Error(`${where}: a manifest is data; only \`import type\` is allowed`);
  }
  return (await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`))
    .default;
}

/** a game as an extension: data only, no code, on by default */
function gameManifest(id: string, game: Game): Manifest {
  if (!game || typeof game !== "object") {
    throw new Error(`shared/games/${id}/game.ts: no default export`);
  }
  const englishFile = join(GAMES, id, "i18n/en.json");
  const name = existsSync(englishFile) && JSON.parse(readFileSync(englishFile, "utf8")).games?.[id];
  if (typeof name !== "string" || !name) {
    throw new Error(`shared/games/${id}/i18n/en.json: no games.${id}`);
  }
  // Settings describes a game itself (src/core/ext/registry.ts)
  return { name, description: "", contributes: { game } };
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
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
      throw new Error(`${where}: the folder name is the id: a-z, 0-9 and -`);
    }
    // the id is the extension's everywhere (its switch, its namespace, html.is-extension-off-<id>)
    if (isGame && existsSync(join(dir, id))) {
      throw new Error(`${where}: src/extensions/${id}/ has the same id`);
    }
    const data = await evaluate(where, manifestFile(src, id));
    const manifest = isGame ? gameManifest(id, data as Game) : (data as Manifest);
    if (!isGame && manifest.contributes?.game) {
      throw new Error(`${where}: a game is a folder of shared/games/, not an extension`);
    }
    check(where, manifest);
    if (!isGame && !extensionIndex(dir, id)) {
      throw new Error(`${where}: no index.ts(x) next to it`);
    }
    out.set(id, manifest);
  }
  // an order cycle among the places' after/before throws here, not in the page
  compile(Object.fromEntries([...out].filter(([, manifest]) => !manifest.contributes?.game)));
  return out;
}

const toSource = JSON.stringify;

/** every extension's buttons for folders, with the extension each is of */
export const folderActionsOf = (manifests: Manifests) =>
  [...manifests].flatMap(([owner, { contributes }]) =>
    (contributes?.folderActions || []).map((action) => ({ owner, ...action })),
  );

/** __EXT__ for boot.ts */
export function bootDefine(manifests: Manifests) {
  const offByDefault: string[] = [];
  const required: string[] = [];
  const classOwners: Record<string, string> = {};
  const viewOwners: Record<string, string> = {};
  const wholePageViews: string[] = [];
  for (const [id, manifest] of manifests) {
    if (manifest.default === false) {
      offByDefault.push(id);
    }
    if (manifest.required) {
      required.push(id);
    }
    for (const className of manifest.contributes?.reserve || []) {
      classOwners[className] = id;
    }
    const views = viewsOf(id, manifest.contributes?.view);
    for (const view of views) {
      viewOwners[view] = id;
    }
    if (manifest.contributes?.places?.["view.center"] && !manifest.contributes.readsRows) {
      wholePageViews.push(...views);
    }
  }
  const folderActions = folderActionsOf(manifests);
  return toSource({
    offByDefault,
    required,
    classOwners,
    viewOwners,
    wholePageViews,
    folderActions,
  });
}

/** virtual:cd-extensions: every built-in extension but the games, compiled, with its English
 *  loadFail (en.json's `<id>.loadFail`) and a loader for its code (one chunk each) */
export function extensionsModule(src: string, manifests: Manifests) {
  const builtIn = Object.fromEntries(
    [...manifests].filter(([, manifest]) => !manifest.contributes?.game),
  );
  const english = JSON.parse(readFileSync(join(src, "i18n/locales/en.json"), "utf8"));
  const entries = compile(builtIn);
  const lines = Object.entries(entries).map(([id, entry]) => {
    const loadFail = english[id]?.loadFail;
    const data = toSource(typeof loadFail === "string" ? { ...entry, loadFail } : entry);
    const index = extensionIndex(extensionsDir(src), id);
    return `  ${toSource(id)}: ${data.slice(0, -1)}, load: () => import(${toSource(index)}) },`;
  });
  return `export default {\n${lines.join("\n")}\n};\n`;
}
