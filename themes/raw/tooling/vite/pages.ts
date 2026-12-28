// The page sources (src/pages/, see shared/tooling/pages.ts). The build's one HTML entry is
// _layout.html with its parts (src/parts/) written in, and nginx-pages.ts puts each page into it
// once Vite has built it; so a page's own markup is never seen by Vite and can't name a file of
// src/assets/ (nginx-pages fails on a /src/ URL), while the layout and its parts can. The dev
// server renders each page whole, through this same hook. It runs before every other HTML step
// (order "pre", and listed before inlineScript in vite.config.ts), so what a part holds is handled
// as if it were written in the entry: its /src/assets/ URLs, its <script data-inline>.
import { readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { splitEdition } from "../../../../shared/tooling/editions.ts";
import { expandIncludes, LAYOUT, renderPage } from "../../../../shared/tooling/pages.ts";

/** the folders a page is made from, relative to Vite's root */
const SOURCE_DIRS = ["src/pages", "src/parts"];

export function pages(): Plugin {
  let root = "";
  let dir = "";
  // every file a page was made from so far, so a change to one rebuilds or reloads
  const sourceFiles = new Set<string>();

  return {
    name: "pages",
    configResolved(config) {
      root = config.root;
      dir = resolve(root, "src/pages");
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, { filename, originalUrl = "/" }) {
        const file = resolve(filename);
        if (dirname(file) !== dir) {
          return html;
        }
        if (basename(file) !== LAYOUT) {
          // the dev server: the edition the address asks for
          return renderPage(file, sourceFiles, html, splitEdition(originalUrl).edition);
        }
        sourceFiles.add(file);
        return expandIncludes(html, file, sourceFiles);
      },
    },
    // a build in watch mode rebuilds when one changes: all of them, as nginx-pages reads the pages
    // only once the bundle is made, where it can't add a watch file
    buildStart() {
      for (const sourceDir of SOURCE_DIRS) {
        for (const name of readdirSync(resolve(root, sourceDir))) {
          this.addWatchFile(join(root, sourceDir, name));
        }
      }
    },
    // the dev server reloads the page, as nothing else picks the file up
    handleHotUpdate({ file, server }) {
      if (!sourceFiles.has(file)) {
        return;
      }
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
