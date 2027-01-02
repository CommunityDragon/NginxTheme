// Builds dist/, the contents of raw's /.theme/ folder, from the pages in src/pages/, each put into
// _layout.html with the head script, the CSS and the page script inlined
// (tooling/vite/nginx-pages.ts):
//   nginx-before.html, nginx-after.html  the listing (_listing.html) cut at its marker into the
//                                        fancyindex header and footer
//   404.html, 500.html                   the status pages (_404.html, _500.html), which the vhost's
//                                        error_page lines send
//   pages.json                           what was written, for the deploy (install-theme.sh)
//   r/search.<hash>.js                   the search dialog, import()ed by the page once it is idle
//   r/worker.<hash>.js                   its worker (classic, IIFE)
//   r/<name>.<hash>.<ext>                every file from src/assets/ the HTML or the CSS references
//   r/badge-<id>.<hash>.webp             each game's badge, from shared/games/<id>/
//   r/<name>.<hash>.<ext>                the brand images from shared/brand/ the HTML references
// Every file under r/ has its content hash in its name, so it can be cached forever.
//
// In the pages, their parts and the CSS, refer to a file in src/assets/ as
// /src/assets/<folder>/<name>; Vite swaps in the hashed URL it is deployed under,
// /.theme/r/<name>.<hash>.<ext>. The folder is dropped there, so every file name in src/assets/
// must be unique. Refer to a file of the repository's shared/ folder as /shared/<path>
// (tooling/vite/shared-files.ts). The lists of games are written in by tooling/vite/games.ts.
//
// `npm run dev` and `npm run preview` serve raw's folders on http://localhost:8080 (PORT) with this
// theme around the listings from RAW (raw.communitydragon.org), and pass everything else on to RAW.
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { touchRules } from "../../shared/tooling/touch.ts";
import { fancyindexDev, upstreamProxy } from "./tooling/vite/fancyindex-dev.ts";
import { games } from "./tooling/vite/games.ts";
import { inlineScript } from "./tooling/vite/inline-script.ts";
import { nginxPages } from "./tooling/vite/nginx-pages.ts";
import { pages } from "./tooling/vite/pages.ts";
import { sharedFiles } from "./tooling/vite/shared-files.ts";

/** The folder the theme is served from on raw. */
const BASE = "/.theme/";
/** raw itself: og:image gets this origin, and the dev server shows its listings by default. */
const LIVE_ORIGIN = "https://raw.communitydragon.org";
/** The server whose listings `npm run dev` and `npm run preview` show (RAW=… to change it). */
const UPSTREAM = process.env.RAW || LIVE_ORIGIN;
const PORT = Number(process.env.PORT) || 8080;
/** The oldest browsers the output has to run in. */
const BROWSER_TARGETS = ["chrome100", "firefox100", "safari15"];

/** A path relative to this file, as an absolute one. */
const fromHere = (relativePath: string) => fileURLToPath(new URL(relativePath, import.meta.url));

/** Output names: each file under r/ with its content hash in its name. */
const HASHED_NAMES = {
  asset: "r/[name].[hash][extname]",
  chunk: "r/[name].[hash].js",
};

// A file of a game's folder (its badge) is named after the game, as each game's is badge.webp.
const GAME_FILE = /(?:^|\/)shared\/games\/([\w-]+)\/([\w-]+)\.\w+$/;
const assetName = ({ originalFileNames }: { originalFileNames: readonly string[] }) => {
  const game = originalFileNames.map((file) => GAME_FILE.exec(file)).find(Boolean);
  return game ? `r/${game[2]}-${game[1]}.[hash][extname]` : HASHED_NAMES.asset;
};

// Vite wraps import() in a helper that preloads the chunk's CSS and shared chunks. search.ts has
// neither (nginx-pages checks), so the helper only has to call the import.
const noPreloadHelper: Plugin = {
  name: "raw:no-preload-helper",
  load(id) {
    if (id !== "\0vite/preload-helper.js") {
      return null;
    }
    return "export const __vitePreload = importChunk => importChunk()";
  },
};

// The page code (page/page.ts and what it imports) is inlined, so the search chunk can't import
// anything from it. A module both import (shared/dom.ts, shared/icons.ts) is resolved a second time
// under another id for search.ts, which bundles its own copy, as each file did when they were built
// separately.
const SEARCH_ENTRY = fromHere("src/scripts/search/search.ts");
/** Added to the id of every module the search chunk imports, directly or not. */
const SEARCH_COPY = "?search";
const ownSearchCopies: Plugin = {
  name: "raw:own-search-copies",
  enforce: "pre",
  async resolveId(source, importer, options) {
    // Only imports made by search.ts or by a module already marked as its copy.
    const importedBySearch = importer === SEARCH_ENTRY || importer?.endsWith(SEARCH_COPY);
    if (!importer || source.includes("?") || !importedBySearch) {
      return null;
    }

    const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
    // A plain module file gets the mark; anything else (external, virtual, already queried) is
    // left as Vite resolved it.
    const isPlainModule =
      resolved && !resolved.external && !resolved.id.includes("?") && !resolved.id.startsWith("\0");
    return isPlainModule ? resolved.id + SEARCH_COPY : resolved;
  },
};

export default defineConfig({
  root: fromHere("."),
  base: BASE,
  publicDir: false,
  appType: "custom",
  plugins: [
    noPreloadHelper,
    ownSearchCopies,
    // first: a page and its parts are then handled as one HTML entry
    pages(),
    games(),
    sharedFiles(),
    inlineScript({ target: BROWSER_TARGETS }),
    nginxPages({
      headerEnd: "<h1>",
      footStart: '<p id="listing-no-matches" hidden>',
      base: BASE,
      origin: LIVE_ORIGIN,
      inline: { entry: "page", lazy: "search" },
      // install-theme.sh checks each live page (the listing's footer) for the search chunk it loads
      mark: /r\/search\.[\w-]+\.js/,
    }),
    // /json/, the thumbnails (/t/) and the theme's own files are passed on, not themed.
    fancyindexDev({ upstream: UPSTREAM, skip: /^\/(json|t|\.theme)\// }),
  ],
  // what a mouse does over something, a finger does while it is down
  css: { postcss: { plugins: [{ postcssPlugin: "touch", OnceExit: touchRules }] } },
  server: { port: PORT, strictPort: true, proxy: upstreamProxy(UPSTREAM, BASE) },
  preview: { port: PORT, strictPort: true, proxy: upstreamProxy(UPSTREAM, BASE) },
  // ascii: non-ASCII characters are escaped, as they were before Vite
  esbuild: { legalComments: "none", charset: "ascii" },
  worker: {
    format: "iife",
    rollupOptions: {
      output: { entryFileNames: HASHED_NAMES.chunk, assetFileNames: HASHED_NAMES.asset },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: BROWSER_TARGETS,
    // terser for the code: a few percent smaller than esbuild's output
    minify: "terser",
    terserOptions: {
      ecma: 2020,
      compress: { passes: 2 },
      // ascii_only: non-ASCII characters are escaped, as the pages carry no charset of their own
      format: { ascii_only: true, comments: false },
    },
    // esbuild for the CSS, which keeps every rule's declarations in their order. Lightning CSS
    // reorders them, and moved body's `font` shorthand after its font-feature-settings, which the
    // shorthand then reset (Inter's single-storey "a" and alternate digits were lost).
    cssMinify: "esbuild",
    assetsDir: "r",
    // every asset stays a file under r/, never a data: URL
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: {
      // the one HTML entry: every page is put into it once Vite has built it (nginx-pages)
      input: { page: fromHere("src/pages/_layout.html") },
      output: {
        entryFileNames: HASHED_NAMES.chunk,
        chunkFileNames: HASHED_NAMES.chunk,
        assetFileNames: assetName,
      },
      // a cycle between modules can run one before its dependencies are initialized
      onwarn(warning, warn) {
        if (warning.code === "CIRCULAR_DEPENDENCY") {
          throw new Error(warning.message);
        }
        warn(warning);
      },
    },
  },
});
