// The pages (src/pages/, see shared/tooling/pages.ts): each one put into _layout.html, its game
// lists written out, minified and filled in. The listing becomes the two halves nginx wraps around
// fancyindex's table; every other page is a whole file. dist/pages.json lists what was written.
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import {
  checkStatusPages,
  cutListing,
  listPages,
  MANIFEST,
  pagesManifest,
  renderPage,
} from "../../../../shared/tooling/pages.ts";
import { expand, type G } from "../extensions/games";
import { BASE, SRC, squash } from "./common";

const PAGES = join(SRC, "pages");

/** every page and part source, relative to src/ (for the watcher and the i18n scan) */
export const pageSources = () =>
  ["pages", "parts"].flatMap((d) => readdirSync(join(SRC, d)).map((f) => `${d}/${f}`));

export function emitPages(
  ctx: {
    emitFile(f: { type: "asset"; fileName: string; source: string }): unknown;
    addWatchFile(f: string): void;
  },
  o: {
    gs: G[];
    /** image name -> URL (assets.ts) */
    img: Record<string, string>;
    /** the inline boot script (boot.ts) */
    bootJs: string;
    /** the core entry chunk and its stylesheet, as file names under dist/ */
    coreFile: string;
    cssFile: string;
  },
) {
  const { gs, img, bootJs, coreFile, cssFile } = o;
  const fill = (html: string) =>
    html
      .replace("%BOOT%", () => bootJs)
      .replaceAll("%CSS%", BASE + cssFile)
      .replaceAll("%CORE%", BASE + coreFile)
      .replace(/%img:([\w-]+)%/g, (_m, k: string) => {
        if (!img[k]) throw new Error(`unknown image ${k}`);
        return img[k];
      });
  const emit = (fileName: string, source: string) =>
    ctx.emitFile({ type: "asset", fileName, source });

  const files = new Set<string>();
  // a page of its own would shadow a game's root or /json/
  const pages = listPages(PAGES, [...gs.map((g) => g.id), "json"]);
  checkStatusPages(pages);
  for (const p of pages) {
    const html = expand(renderPage(p.file, files), gs).replace(
      /(<script type=application\/ld\+json>)([\s\S]*?)(<\/script>)/g,
      (_m, open: string, json: string, close: string) =>
        open + JSON.stringify(JSON.parse(json)) + close,
    );
    if (p.kind === "listing") {
      const [header, footer] = cutListing(html).map((h) => fill(squash(h)));
      if (!/<h1 id="?path"?[^>]*>$/.test(header))
        throw new Error(`${relative(SRC, p.file)}: the header must end with the open <h1 id=path>`);
      emit("nginx-before.html", header);
      emit("nginx-after.html", footer);
      // the explore vhost's fancyindex_header / fancyindex_footer read these names; same bytes
      emit("header.html", header);
      emit("footer.html", footer);
      continue;
    }
    // A folder's one heading is its path (src/core/seo.ts); a page without an <h1> of its own
    // gets the hero title as its heading.
    let page = squash(html);
    if (!page.includes("<h1"))
      page = page.replace(
        /<div id=heroH1 ([^>]*>[\s\S]*?)<\/div><p id=heroP/,
        "<h1 id=heroH1 $1</h1><p id=heroP",
      );
    if (page.split("<h1").length !== 2)
      throw new Error(`${relative(SRC, p.file)}: needs exactly one <h1>`);
    page = fill(page);
    emit(p.out, page);
    // the vhost serves / from home.html until it reads pages/index.html
    if (p.kind === "index") emit("home.html", page);
  }
  const listing = { header: "nginx-before.html", footer: "nginx-after.html" };
  const index = pages.find((p) => p.kind === "index");
  const legacy: Record<string, string> = {
    "header.html": listing.header,
    "footer.html": listing.footer,
  };
  if (index) legacy["home.html"] = index.out;
  emit(MANIFEST, `${JSON.stringify(pagesManifest(pages, listing, legacy), null, 2)}\n`);
  for (const f of files) ctx.addWatchFile(f);
}
