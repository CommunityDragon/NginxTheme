// Vite plugin that turns the bundle into the pages nginx serves (src/pages/: the two halves it
// wraps around its fancyindex output, nginx-before.html and nginx-after.html, home and the 404)
// plus hashed assets under dist/v5/. Everything here runs at build time only. The parts, in
// tooling/plugin/:
//   common   paths, helpers, the build state (manifests, games)
//   assets   the images
//   i18n     the per-language dictionary scripts
//   boot     the inline boot script (src/boot/)
//   pages    the pages: the listing's halves, home and the status pages
//   virtual  the virtual:cd-* modules
//   css      a stylesheet's game tokens
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { gameList } from "../extensions/games";
import { readManifests } from "../extensions/manifests";
import { emitImages } from "./assets";
import { bootFiles, buildBoot } from "./boot";
import { SOURCE_DIR, type State, watchGames, watchManifests } from "./common";
import { cssPlugin } from "./css";
import { emitDictionaries, LANG_CSS } from "./i18n";
import { emitPages, pageSources } from "./pages";
import { loadVirtual, VIRTUAL } from "./virtual";

/** the theme's Vite plugins: the main one (virtual modules, then the pages, dictionaries, images
 *  and boot script) and the stylesheets' (css.ts) */
export default function theme(): Plugin[] {
  /** read again at the start of every build */
  const state: State = { watch: false, manifests: new Map(), games: [] };
  const main: Plugin = {
    name: "cd-theme",
    config: (_config, env) => {
      state.watch = env.mode === "development";
    },
    async buildStart() {
      state.manifests = await readManifests(SOURCE_DIR);
      state.games = gameList(SOURCE_DIR, state.manifests);
      watchManifests(this, state);
    },
    resolveId: (id) => (VIRTUAL.has(id) ? `\0${id}` : null),
    // `vite build --watch` keeps a module's transform while its source is unchanged, so its
    // import.meta.glob would never see a language file added (or renamed) after the start. Each
    // glob's directory becomes a transform dependency: a file appearing or going there re-runs it.
    transform(code, id) {
      if (!state.watch || !code.includes("import.meta.glob")) {
        return null;
      }
      for (const globCall of code.matchAll(
        /import\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g,
      )) {
        for (const [, pattern] of globCall[1].matchAll(/["'](\.\.?\/[^"']*\*[^"']*)["']/g)) {
          this.addWatchFile(
            join(
              dirname(id.split("?")[0]),
              pattern.slice(0, pattern.lastIndexOf("/", pattern.indexOf("*"))),
            ),
          );
        }
      }
      return null;
    },
    load(id) {
      return loadVirtual(this, state, id);
    },
    async generateBundle(_options, bundle) {
      const sources = [...pageSources(), ...bootFiles()];
      this.addWatchFile(join(SOURCE_DIR, "pages"));
      for (const file of sources) {
        this.addWatchFile(join(SOURCE_DIR, file));
      }
      this.addWatchFile(LANG_CSS);
      watchGames(this, state);

      const imageUrls = emitImages(this, state.games);
      const i18n = await emitDictionaries(this, state.games, sources);

      // the entry chunk + its CSS
      const core = Object.values(bundle).find(
        (chunk) => chunk.type === "chunk" && chunk.isEntry && chunk.name === "core",
      );
      if (core?.type !== "chunk") {
        throw new Error("core entry missing");
      }
      const css = [...(core.viteMetadata?.importedCss ?? [])];
      if (css.length !== 1) {
        throw new Error(`expected one CSS file, got ${css.length}`);
      }

      // the inline boot script (theme, page type, locale) with the asset maps baked in
      const boot = await buildBoot(state.games, state.manifests, i18n, imageUrls, state.watch);
      for (const input of boot.inputs) {
        this.addWatchFile(input);
      }

      emitPages(this, {
        games: state.games,
        imageUrls,
        bootJs: boot.code,
        coreFile: core.fileName,
        cssFile: css[0],
      });
    },
  };
  return [main, cssPlugin(state)];
}
