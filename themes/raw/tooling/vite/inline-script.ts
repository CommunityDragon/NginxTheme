// <script data-inline="src/x.js"></script> in an HTML entry becomes <script>…</script> holding that
// file, minified to a classic IIFE. For code that has to run before first paint, so it can't wait
// for a module to load. The file can't import anything, as nothing is bundled into it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Plugin, transformWithEsbuild } from "vite";

/** The placeholder tag, with the file's path (relative to Vite's root) in data-inline. */
const INLINE_SCRIPT_TAG = /<script data-inline="([^"]+)"><\/script>/g;

export function inlineScript({ target }: { target: string[] }): Plugin {
  let root = "";
  // every file inlined so far, so a change to one rebuilds or reloads
  const inlinedFiles = new Set<string>();

  /** The file at `relativePath`, minified to a classic IIFE that is safe inside a <script>. */
  const compile = async (relativePath: string) => {
    const file = resolve(root, relativePath);
    inlinedFiles.add(file);
    const source = readFileSync(file, "utf8");
    if (/^\s*(import|export)\b/m.test(source)) {
      throw new Error(`${relativePath}: an inlined script can't import or export`);
    }
    const { code } = await transformWithEsbuild(source, file, {
      minify: true,
      format: "iife",
      target,
      legalComments: "none",
      charset: "ascii",
      // no "use strict" from the project's tsconfig: the inlined script was never strict
      tsconfigRaw: { compilerOptions: { alwaysStrict: false } },
    });
    const minified = code.trim();
    if (/<\/script/i.test(minified)) {
      throw new Error(`${relativePath}: the minified code contains </script`);
    }
    if (!/^[\x20-\x7e\t\n]*$/.test(minified)) {
      throw new Error(`${relativePath}: the minified code is not plain ASCII`);
    }
    return minified;
  };

  return {
    name: "inline-script",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html) {
        const relativePaths = [...html.matchAll(INLINE_SCRIPT_TAG)].map((match) => match[1]);
        const scripts = await Promise.all(relativePaths.map(compile));
        // replace() visits the tags in the same order matchAll() found them
        let tagIndex = 0;
        return html.replace(INLINE_SCRIPT_TAG, () => `<script>${scripts[tagIndex++]}</script>`);
      },
    },
    // a build in watch mode rebuilds when an inlined file changes
    buildEnd() {
      for (const file of inlinedFiles) {
        this.addWatchFile(file);
      }
    },
    // the dev server reloads the page, as nothing else picks the file up
    handleHotUpdate({ file, server }) {
      if (!inlinedFiles.has(file)) {
        return;
      }
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
