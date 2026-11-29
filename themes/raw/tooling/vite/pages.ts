// The page sources (src/pages/, see shared/tooling/pages.ts): an HTML entry there is put into its
// folder's _layout.html, with the parts both include (src/parts/). This runs before every other
// HTML step (order "pre", and listed before inlineScript in vite.config.ts), so what a part holds
// is handled as if it were written in the entry: its /src/assets/ URLs, its <script data-inline>.
import { basename, dirname, resolve } from "node:path";
import type { Plugin } from "vite";
import { LAYOUT, renderPage } from "../../../../shared/tooling/pages.ts";

export function pages(): Plugin {
  let dir = "";
  // every file a page was made from so far, so a change to one rebuilds or reloads
  const sourceFiles = new Set<string>();

  return {
    name: "pages",
    configResolved(config) {
      dir = resolve(config.root, "src/pages");
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, { filename }) {
        const file = resolve(filename);
        if (dirname(file) !== dir || basename(file) === LAYOUT) return html;
        return renderPage(file, sourceFiles, html);
      },
    },
    // a build in watch mode rebuilds when one changes
    buildEnd() {
      for (const file of sourceFiles) this.addWatchFile(file);
    },
    // the dev server reloads the page, as nothing else picks the file up
    handleHotUpdate({ file, server }) {
      if (!sourceFiles.has(file)) return;
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
