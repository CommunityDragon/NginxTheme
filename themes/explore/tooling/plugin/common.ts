// Paths, small helpers and the build state the theme-plugin modules share.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { GAMES } from "../../../../shared/tooling/games.ts";
import type { BuildGame } from "../extensions/games";
import { extensionsDir, type Manifests, manifestFile } from "../extensions/manifests";

/** themes/explore/ */
export const root = fileURLToPath(new URL("../..", import.meta.url));
/** themes/explore/src/ */
export const SOURCE_DIR = join(root, "src");
/** the URL path the theme's files are served under */
export const BASE = "/.theme/";
/** the two scripts _layout.html names: the inline boot script and the deferred module (core) */
export const BOOT_ENTRY = "src/boot/boot.ts";
export const CORE_ENTRY = "src/core/main.ts";
/** the script of a frame on somebody else's page (embed.ts) */
export const EMBED_ENTRY = "src/embed/main.tsx";

/** a flat dictionary: key -> string */
export type Dict = Record<string, string>;
/** a parsed JSON object */
export type Json = Record<string, unknown>;

/** what a build reads once at its start: the manifests and the games among them
 *  (tooling/extensions/games.ts) */
export interface State {
  watch: boolean;
  manifests: Manifests;
  games: BuildGame[];
}
/** the part of a plugin context that adds a watch file */
export type Watch = { addWatchFile(file: string): void };

/** src/extensions/<id>/manifest.ts and shared/games/<id>/game.ts, read again at the start of every
 *  build (tooling/extensions/manifests.ts) */
export const watchManifests = (ctx: Watch, state: State) => {
  ctx.addWatchFile(extensionsDir(SOURCE_DIR));
  ctx.addWatchFile(GAMES);
  for (const id of state.manifests.keys()) {
    ctx.addWatchFile(manifestFile(SOURCE_DIR, id));
  }
};
/** a game's folder (its images) and strings */
export const watchGames = (ctx: Watch, state: State) => {
  watchManifests(ctx, state);
  for (const game of state.games) {
    ctx.addWatchFile(game.dir);
    const i18nDir = join(game.dir, "i18n");
    if (existsSync(i18nDir)) {
      for (const name of readdirSync(i18nDir)) {
        ctx.addWatchFile(join(i18nDir, name));
      }
    }
  }
};

/** a file under src/, as text */
export const readSrc = (relativePath: string) =>
  readFileSync(join(SOURCE_DIR, relativePath), "utf8");
/** `code` without the empty `export {}` a bundle of a module with no exports ends in */
export const noExport = (code: string) => code.replace(/export\s*\{\s*\};?/g, "").trim();
/** the first 6 hex digits of `content`'s SHA-256, for file names */
export const hash6 = (content: string | Buffer) =>
  createHash("sha256").update(content).digest("hex").slice(0, 6);
/** whitespace between tags that spans a newline is dropped; same-line spaces are kept */
export const squash = (html: string) =>
  html
    .replace(/<!--(?!\[)[\s\S]*?-->/g, "")
    .replace(/>\s*\n\s*</g, "><")
    .replace(/\n\s*/g, " ")
    .trim();
