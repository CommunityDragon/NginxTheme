// Stylesheets: their game tokens (__game__ …) written out per game, before Vite's CSS plugin
// reads them.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { gameCss } from "../extensions/game-css";
import { type State, type Watch, watchManifests } from "./common";

/** a sheet's relative `@import "./x.css";` lines replaced by the files' text, so the game tokens in
 *  partials (src/styles/main.css lists them) are written out like those in the sheet itself.
 *  Vite would inline them later, from disk, where no plugin sees them. */
const inlineImports = (code: string, file: string, ctx: Watch): string =>
  code.replace(/^@import\s+["'](\.\/[^"']+\.css)["'];[ \t]*$/gm, (_m, importPath) => {
    const importedFile = join(dirname(file), importPath);
    ctx.addWatchFile(importedFile);
    return inlineImports(readFileSync(importedFile, "utf8"), importedFile, ctx);
  });

/** the plugin that writes out a stylesheet's game tokens (game-css.ts) */
export const cssPlugin = (state: State): Plugin => ({
  name: "cd-theme-css",
  enforce: "pre",
  transform(code, id) {
    const file = id.split("?")[0];
    if (!file.endsWith(".css")) {
      return null;
    }
    const css = gameCss(inlineImports(code, file, this), state.games);
    if (css === null) {
      return null;
    }
    watchManifests(this, state);
    return { code: css, map: null };
  },
});
