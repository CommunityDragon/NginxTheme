// Vite plugin that turns the bundle into the pages nginx serves (src/pages/: the two halves it
// wraps around its fancyindex output, nginx-before.html and nginx-after.html, home and the 404)
// plus hashed assets under dist/v5/. Everything here runs at build time only. The parts, in
// tooling/plugin/:
//   common   paths, helpers, the build state (manifests, games)
//   assets   the images
//   i18n     the per-language dictionary scripts
//   boot     the inline boot script (src/boot/)
//   pages    the pages: the listing's halves, home and the status pages
//   previews the words of the link previews, for the server
//   virtual  the virtual:cd-* modules
//   css      a stylesheet's game tokens
//   touch    what it does under a mouse, for a finger
//   embed    the page in a frame on somebody else's page, a bundle of its own
//   preload  how a chunk that is imported later gets its styles
//   strings  an extension's own strings
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { gameList } from "../extensions/games";
import { folderActionsOf, readManifests } from "../extensions/manifests";
import { emitImages } from "./assets";
import { bootFiles, buildBoot } from "./boot";
import { SOURCE_DIR, type State, watchGames, watchManifests } from "./common";
import { cssPlugin } from "./css";
import { buildEmbed, emitEmbed } from "./embed";
import { emitDictionaries, LANG_CSS, WORDS } from "./i18n";
import { emitPages, pageSources } from "./pages";
import { emitPreviews } from "./previews";
import { hasStrings, STRINGS_CODE } from "./strings";
import { loadVirtual, VIRTUAL } from "./virtual";

/** the theme's Vite plugins: the main one (virtual modules, then the pages, dictionaries, images
 *  and boot script) and the stylesheets' (css.ts) */
export default function theme(): Plugin[] {
  /** read again at the start of every build */
  const state: State = { watch: false, manifests: new Map(), games: [] };
  let embed: Awaited<ReturnType<typeof buildEmbed>>;
  const main: Plugin = {
    name: "cd-theme",
    config: (_config, env) => {
      state.watch = env.mode === "development";
    },
    async buildStart() {
      state.manifests = await readManifests(SOURCE_DIR);
      state.games = gameList(SOURCE_DIR, state.manifests);
      watchManifests(this, state);
      // one after the other: both at once take twice the memory
      embed = await buildEmbed(state);
    },
    resolveId: (id) => (VIRTUAL.has(id) ? `\0${id}` : null),
    transform(code, id) {
      const full = code + extensionCode(id);
      if (state.watch && full.includes("import.meta.glob")) {
        watchGlobs(this, full, id);
      }
      return full !== code ? { code: full, map: null } : null;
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
      const i18n = await emitDictionaries(this, state, {
        pageFiles: sources,
        bootKeys: new Set(folderActionsOf(state.manifests).map(({ label }) => label)),
      });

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
      const boot = await buildBoot(state, {
        i18n,
        imageUrls,
        embed: { ...emitEmbed(this, embed, bundle), logo: imageUrls["logo-white"] },
      });
      for (const input of boot.inputs) {
        this.addWatchFile(input);
      }

      emitPages(this, {
        games: state.games,
        manifests: state.manifests,
        imageUrls,
        bootJs: boot.code,
        coreFile: core.fileName,
        cssFile: css[0],
      });
      emitPreviews(this, state, imageUrls);
    },
  };
  return [main, cssPlugin(state)];
}

/** an extension's index.ts(x) */
const EXTENSION_INDEX = /\/src\/extensions\/([a-z0-9-]+)\/index\.tsx?$/;

/**
 * What the build adds to an extension's code for the runtime (core/ext/runtime.ts), which awaits
 * both before its setup: its English strings and a loader for each other language's (__en,
 * __strings: ext.t), when it has an i18n/ folder; the view words, for those of WORDS (__words).
 * Plain JS: esbuild has run already, Vite's import.meta.glob plugin runs after this.
 */
function extensionCode(id: string) {
  const [, name] = id.split("?")[0].match(EXTENSION_INDEX) || [];
  if (!name) {
    return "";
  }
  let code = "";
  if (hasStrings(id.split("?")[0])) {
    code += STRINGS_CODE;
  }
  if (WORDS.includes(name)) {
    code += `
export { waitForViewWords as __words } from "../../core/ext/words.ts";`;
  }
  return code;
}

/** `vite build --watch` keeps a module's transform while its source is unchanged, so its
 *  import.meta.glob would never see a language file added (or renamed) after the start. Each glob's
 *  directory becomes a transform dependency: a file appearing or going there re-runs it */
function watchGlobs(ctx: { addWatchFile(file: string): void }, code: string, id: string) {
  for (const globCall of code.matchAll(
    /import\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g,
  )) {
    for (const [, pattern] of globCall[1].matchAll(/["'](\.\.?\/[^"']*\*[^"']*)["']/g)) {
      ctx.addWatchFile(
        join(
          dirname(id.split("?")[0]),
          pattern.slice(0, pattern.lastIndexOf("/", pattern.indexOf("*"))),
        ),
      );
    }
  }
}
