// <!-- include: src/html/x.html --> in an HTML entry becomes the markup in that file, so index.html
// can stay the page's frame while each part of the page has a file of its own (src/html/).
//
// The comment must be alone on its line. Every line of the file gets the comment's indentation, so
// a part is written from column 0. An included file can't include another one. This runs before
// every other HTML step (order 'pre', and listed before inlineScript in vite.config.ts), so what an
// included file holds is handled as if it were written in index.html: its /src/assets/ URLs, its
// <script data-inline>.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

/** The placeholder comment, alone on its line: its indentation, and the file's path (relative to
 * Vite's root). */
const INCLUDE_COMMENT = /^([ \t]*)<!-- include: (\S+) -->$/gm;
/** Any include comment, to catch one that the pattern above did not take. */
const ANY_INCLUDE = "<!-- include:";

export function htmlIncludes(): Plugin {
  let root = "";
  // every file included so far, so a change to one rebuilds or reloads
  const includedFiles = new Set<string>();

  /** The markup in the file at `relativePath`, every line indented by `indent`. */
  const read = (relativePath: string, indent: string) => {
    const file = resolve(root, relativePath);
    includedFiles.add(file);
    const markup = readFileSync(file, "utf8").replace(/\n$/, "");
    if (markup.includes(ANY_INCLUDE))
      throw new Error(`${relativePath}: an included file can't include another one`);
    // blank lines stay empty, with no indentation on them
    return markup
      .split("\n")
      .map((line) => (line ? indent + line : line))
      .join("\n");
  };

  return {
    name: "html-includes",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const expanded = html.replace(INCLUDE_COMMENT, (_, indent: string, relativePath: string) =>
          read(relativePath, indent),
        );
        if (expanded.includes(ANY_INCLUDE))
          throw new Error("an include comment has to be alone on its line");
        return expanded;
      },
    },
    // a build in watch mode rebuilds when an included file changes
    buildEnd() {
      for (const file of includedFiles) this.addWatchFile(file);
    },
    // the dev server reloads the page, as nothing else picks the file up
    handleHotUpdate({ file, server }) {
      if (!includedFiles.has(file)) return;
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
