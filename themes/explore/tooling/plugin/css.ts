// Stylesheets: their game tokens (__game__ …) written out per game, and what they do under a mouse
// for a finger (shared/tooling/touch.ts), before Vite's CSS plugin reads them.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { forTouch } from "../../../../shared/tooling/touch";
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

/** the plugin that writes out a stylesheet's game tokens (game-css.ts) and its styles for touch */
export const cssPlugin = (state: State): Plugin => ({
  name: "cd-theme-css",
  enforce: "pre",
  transform(code, id) {
    const file = id.split("?")[0];
    if (!file.endsWith(".css")) {
      return null;
    }
    const sheet = inlineImports(code, file, this);
    const css = gameCss(sheet, state.games);
    if (css !== null) {
      watchManifests(this, state);
    }
    return { code: forTouch(css ?? sheet), map: null };
  },
});
