// Vite plugin that turns the bundle into the two files nginx concatenates around its
// fancyindex output (dist/nginx-before.html, dist/nginx-after.html) plus hashed assets
// under dist/v5/. Everything here runs at build time only. The parts, in scripts/theme/:
//   common   paths, helpers, the build state (manifests, games)
//   assets   the images
//   i18n     the per-language dictionary scripts
//   boot     the inline boot script (src/boot/)
//   shell    nginx-before/after.html, header/footer, home and 404
//   virtual  the virtual:cd-* modules
//   css      a stylesheet's game tokens
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { readManifests } from "./ext";
import { gameList } from "./games";
import { emitImages } from "./theme/assets";
import { bootFiles, buildBoot } from "./theme/boot";
import { SRC, type State, watchGames, watchManifests } from "./theme/common";
import { cssPlugin } from "./theme/css";
import { emitDictionaries, LANG_CSS } from "./theme/i18n";
import { emitShell, SHELL_FILES } from "./theme/shell";
import { loadVirtual, VIRTUAL } from "./theme/virtual";

export { EN_ID } from "./theme/virtual";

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
            join(
              dirname(id.split("?")[0]),
              p.slice(0, p.lastIndexOf("/", p.indexOf("*"))),
            ),
          );
      return null;
    },
    load(id) {
      return loadVirtual(this, st, id);
    },
    async generateBundle(_o, bundle) {
      const boots = bootFiles();
      for (const f of [...SHELL_FILES, ...boots])
        this.addWatchFile(join(SRC, f));
      this.addWatchFile(LANG_CSS);
      watchGames(this, st);

      const img = emitImages(this, st.gs);
      const i18n = await emitDictionaries(this, st.gs, [
        ...SHELL_FILES,
        ...boots,
      ]);

      // the entry chunk + its CSS
      const core = Object.values(bundle).find(
        (c) => c.type === "chunk" && c.isEntry && c.name === "core",
      );
      if (core?.type !== "chunk") throw new Error("core entry missing");
      const css = [...(core.viteMetadata?.importedCss ?? [])];
      if (css.length !== 1)
        throw new Error(`expected one CSS file, got ${css.length}`);

      // the inline boot script (theme, page type, locale) with the asset maps baked in
      const boot = await buildBoot(st.gs, st.ms, i18n, img, st.watch);
      for (const f of boot.inputs) this.addWatchFile(f);

      emitShell(this, {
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
