// A page or a part refers to a file of the repository's shared/ folder (a game's badge, a brand
// image) as "/shared/<path>". Vite resolves a page's "/<path>" against raw's folder, so this swaps
// in what it does find: the file's path relative to the page in a build (which then emits it like
// any other), and /@fs/<absolute path> on the dev server, which serves any file of the repository.
import { dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { outsideCode } from "./html.ts";

/** the repository's shared/, absolute */
const SHARED = fileURLToPath(new URL("../../../../shared/", import.meta.url));
/** an attribute value naming a file of shared/ */
const SHARED_URL = /(["'])\/shared\/([\w./-]+)\1/g;

const slashes = (path: string) => path.split(sep).join("/");

/** Swaps every "/shared/…" URL outside the scripts and styles. After pages() and games(). */
export function sharedFiles(): Plugin {
  return {
    name: "raw:shared-files",
    transformIndexHtml: {
      order: "pre",
      handler(html, { filename, server }) {
        if (!html.includes("/shared/")) {
          return html;
        }
        return outsideCode(html, (outside) =>
          outside.replace(SHARED_URL, (_url, quote: string, path: string) => {
            const file = SHARED + path;
            const url = server
              ? `/@fs/${slashes(file).replace(/^\//, "")}`
              : slashes(relative(dirname(filename), file));
            return quote + url + quote;
          }),
        );
      },
    },
  };
}
