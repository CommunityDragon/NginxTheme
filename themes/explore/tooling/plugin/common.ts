// Paths, small helpers and the build state the theme-plugin modules share.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { GAMES } from "../../../../shared/tooling/games.ts";
import type { G } from "../extensions/games";
import { extDir, type Manifests, manifestFile } from "../extensions/manifests";

export const root = fileURLToPath(new URL("../..", import.meta.url));
export const SRC = join(root, "src");
export const BASE = "/.theme/";

export type Dict = Record<string, string>;
export type Json = Record<string, unknown>;

/** what a build reads once at its start: the manifests and the games among them (tooling/extensions/games.ts) */
export interface State {
  watch: boolean;
  ms: Manifests;
  gs: G[];
}
export type Watch = { addWatchFile(f: string): void };

/** src/extensions/<id>/manifest.ts and shared/games/<id>/game.ts, read again at the start of every
 *  build (tooling/extensions/manifests.ts) */
export const watchManifests = (ctx: Watch, st: State) => {
  ctx.addWatchFile(extDir(SRC));
  ctx.addWatchFile(GAMES);
  for (const id of st.ms.keys()) ctx.addWatchFile(manifestFile(SRC, id));
};
/** a game's folder (its images) and strings */
export const watchGames = (ctx: Watch, st: State) => {
  watchManifests(ctx, st);
  for (const g of st.gs) {
    ctx.addWatchFile(g.dir);
    const i = join(g.dir, "i18n");
    if (existsSync(i)) for (const f of readdirSync(i)) ctx.addWatchFile(join(i, f));
  }
};

export const readSrc = (f: string) => readFileSync(join(SRC, f), "utf8");
export const noExport = (js: string) => js.replace(/export\s*\{\s*\};?/g, "").trim();
export const hash6 = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex").slice(0, 6);
/** whitespace between tags that spans a newline is dropped; same-line spaces are kept */
export const squash = (html: string) =>
  html
    .replace(/<!--(?!\[)[\s\S]*?-->/g, "")
    .replace(/>\s*\n\s*</g, "><")
    .replace(/\n\s*/g, " ")
    .trim();
