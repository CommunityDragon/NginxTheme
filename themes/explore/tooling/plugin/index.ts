// Vite plugin that turns the bundle into the pages nginx serves (src/pages/: the two halves it
// wraps around its fancyindex output, nginx-before.html and nginx-after.html, home and the 404)
// plus hashed assets under dist/v5/. Everything here runs at build time only. The parts, in tooling/plugin/:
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
import { SRC, type State, watchGames, watchManifests } from "./common";
import { cssPlugin } from "./css";
import { emitDictionaries, LANG_CSS } from "./i18n";
import { emitPages, pageSources } from "./pages";
import { loadVirtual, VIRTUAL } from "./virtual";

export { EN_ID } from "./virtual";

export default function theme(): Plugin[] {
  /** read again at the start of every build */
  const st: State = { watch: false, ms: new Map(), gs: [] };
  const main: Plugin = {
    name: "cd-theme",
    config: (_c, env) => {
      st.watch = env.mode === "development";
    },
    async buildStart() {
      st.ms = await readManifests(SRC);
      st.gs = gameList(SRC, st.ms);
      watchManifests(this, st);
    },
    resolveId: (id) => (VIRTUAL.has(id) ? `\0${id}` : null),
    // `vite build --watch` keeps a module's transform while its source is unchanged, so its
    // import.meta.glob would never see a language file added (or renamed) after the start. Each
    // glob's directory becomes a transform dependency: a file appearing or going there re-runs it.
    transform(code, id) {
      if (!st.watch || !code.includes("import.meta.glob")) return null;
      for (const m of code.matchAll(
        /import\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g,
      ))
        for (const [, p] of m[1].matchAll(/["'](\.\.?\/[^"']*\*[^"']*)["']/g))
          this.addWatchFile(
            join(dirname(id.split("?")[0]), p.slice(0, p.lastIndexOf("/", p.indexOf("*")))),
          );
      return null;
    },
    load(id) {
      return loadVirtual(this, st, id);
    },
    async generateBundle(_o, bundle) {
      const sources = [...pageSources(), ...bootFiles()];
      this.addWatchFile(join(SRC, "pages"));
      for (const f of sources) this.addWatchFile(join(SRC, f));
      this.addWatchFile(LANG_CSS);
      watchGames(this, st);

      const img = emitImages(this, st.gs);
      const i18n = await emitDictionaries(this, st.gs, sources);

      // the entry chunk + its CSS
      const core = Object.values(bundle).find(
        (c) => c.type === "chunk" && c.isEntry && c.name === "core",
      );
      if (core?.type !== "chunk") throw new Error("core entry missing");
      const css = [...(core.viteMetadata?.importedCss ?? [])];
      if (css.length !== 1) throw new Error(`expected one CSS file, got ${css.length}`);

      // the inline boot script (theme, page type, locale) with the asset maps baked in
      const boot = await buildBoot(st.gs, st.ms, i18n, img, st.watch);
      for (const f of boot.inputs) this.addWatchFile(f);

      emitPages(this, {
        gs: st.gs,
        img,
        bootJs: boot.code,
        coreFile: core.fileName,
        cssFile: css[0],
      });
    },
  };
  return [main, cssPlugin(st)];
}
