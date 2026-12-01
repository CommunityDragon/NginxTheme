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
import { type BuildGame, expand } from "../extensions/games";
import { BASE, BOOT_ENTRY, CORE_ENTRY, SOURCE_DIR, squash } from "./common";

const PAGES = join(SOURCE_DIR, "pages");

/** every page and part source, relative to src/ (for the watcher and the i18n scan) */
export const pageSources = () =>
  ["pages", "parts"].flatMap((folder) =>
    readdirSync(join(SOURCE_DIR, folder)).map((file) => `${folder}/${file}`),
  );

/** emits every page (see the header) and dist/pages.json */
export function emitPages(
  ctx: {
    emitFile(asset: { type: "asset"; fileName: string; source: string }): unknown;
    addWatchFile(file: string): void;
  },
  options: {
    games: BuildGame[];
    /** image name -> URL (assets.ts) */
    imageUrls: Record<string, string>;
    /** the inline boot script (boot.ts) */
    bootJs: string;
    /** the core entry chunk and its stylesheet, as file names under dist/ */
    coreFile: string;
    cssFile: string;
  },
) {
  const { games, imageUrls, bootJs, coreFile, cssFile } = options;
  // _layout.html names the source files; the page gets the built ones
  const bootTag = new RegExp(`<script data-inline="?${BOOT_ENTRY}"?></script>`);
  const coreSource = new RegExp(`src="?/${CORE_ENTRY}"?`);
  const fill = (html: string) =>
    html
      .replace(bootTag, () => `<script>${bootJs}</script>`)
      .replace(coreSource, `src=${BASE}${coreFile}`)
      .replaceAll("%CSS%", BASE + cssFile)
      .replace(/%img:([\w-]+)%/g, (_m, name: string) => {
        if (!imageUrls[name]) {
          throw new Error(`unknown image ${name}`);
        }
        return imageUrls[name];
      });
  const emit = (fileName: string, source: string) =>
    ctx.emitFile({ type: "asset", fileName, source });

  const files = new Set<string>();
  // a page of its own would shadow a game's root or /json/
  const pages = listPages(PAGES, [...games.map((game) => game.id), "json"]);
  checkStatusPages(pages);
  for (const entry of pages) {
    const html = expand(renderPage(entry.file, files), games).replace(
      /(<script type=application\/ld\+json>)([\s\S]*?)(<\/script>)/g,
      (_m, open: string, json: string, close: string) =>
        open + JSON.stringify(JSON.parse(json)) + close,
    );
    if (!bootTag.test(html) || !coreSource.test(html)) {
      throw new Error(
        `${relative(SOURCE_DIR, entry.file)}: _layout.html must name ${BOOT_ENTRY} and /${CORE_ENTRY}`,
      );
    }
    if (entry.kind === "listing") {
      const [header, footer] = cutListing(html).map((half) => fill(squash(half)));
      if (!/<h1 id="?path"?[^>]*>$/.test(header)) {
        throw new Error(
          `${relative(SOURCE_DIR, entry.file)}: the header must end with the open <h1 id=path>`,
        );
      }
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
    if (!page.includes("<h1")) {
      page = page.replace(
        /<div id=heroH1 ([^>]*>[\s\S]*?)<\/div><p id=heroP/,
        "<h1 id=heroH1 $1</h1><p id=heroP",
      );
    }
    if (page.split("<h1").length !== 2) {
      throw new Error(`${relative(SOURCE_DIR, entry.file)}: needs exactly one <h1>`);
    }
    page = fill(page);
    emit(entry.out, page);
    // the vhost serves / from home.html until it reads pages/index.html
    if (entry.kind === "index") {
      emit("home.html", page);
    }
  }
  const listing = { header: "nginx-before.html", footer: "nginx-after.html" };
  const index = pages.find((entry) => entry.kind === "index");
  const legacy: Record<string, string> = {
    "header.html": listing.header,
    "footer.html": listing.footer,
  };
  if (index) {
    legacy["home.html"] = index.out;
  }
  emit(MANIFEST, `${JSON.stringify(pagesManifest(pages, listing, legacy), null, 2)}\n`);
  for (const file of files) {
    ctx.addWatchFile(file);
  }
}
