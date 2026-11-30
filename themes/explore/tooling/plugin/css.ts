// Stylesheets: a game's tokens (__game__ …) written out per game, before Vite's CSS plugin reads them.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { gameCss } from "../extensions/game-css";
import { type State, type Watch, watchManifests } from "./common";

/** a sheet's relative `@import "./x.css";` lines replaced by the files' text, so the game tokens in
 *  partials (src/styles/main.css lists them) are written out like those in the sheet itself.
 *  Vite would inline them later, from disk, where no plugin sees them. */
const inlineImports = (code: string, file: string, ctx: Watch): string =>
  code.replace(/^@import\s+["'](\.\/[^"']+\.css)["'];[ \t]*$/gm, (_m, rel) => {
    const f = join(dirname(file), rel);
    ctx.addWatchFile(f);
    return inlineImports(readFileSync(f, "utf8"), f, ctx);
  });

export const cssPlugin = (st: State): Plugin => ({
  name: "cd-theme-css",
  enforce: "pre",
  transform(code, id) {
    const file = id.split("?")[0];
    if (!file.endsWith(".css")) return null;
    const out = gameCss(inlineImports(code, file, this), st.gs);
    if (out === null) return null;
    watchManifests(this, st);
    return { code: out, map: null };
  },
});
