// The pages (src/pages/, see shared/tooling/pages.ts): each one put into _layout.html, its game
// lists written out, minified and filled in. The listing becomes the two halves nginx wraps around
// fancyindex's table; every other page is a whole file. dist/pages.json lists what was written.
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import {
  CN,
  type Edition,
  linksUnder,
  translateMarkup,
} from "../../../../shared/tooling/editions.ts";
import {
  checkStatusPages,
  cutListing,
  listPages,
  MANIFEST,
  type Page,
  pagesManifest,
  renderPage,
} from "../../../../shared/tooling/pages.ts";
import { type BuildGame, expand } from "../extensions/games";
import type { Manifests } from "../extensions/manifests";
import { BASE, BOOT_ENTRY, CORE_ENTRY, SOURCE_DIR, squash } from "./common";
import { locale } from "./i18n";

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
    manifests: Manifests;
    /** image name -> URL (assets.ts) */
    imageUrls: Record<string, string>;
    /** the inline boot script (boot.ts) */
    bootJs: string;
    /** the core entry chunk and its stylesheet, as file names under dist/ */
    coreFile: string;
    cssFile: string;
  },
) {
  const { games, manifests, imageUrls, bootJs, coreFile, cssFile } = options;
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
  // a page of its own would shadow a game's root or /json/, and /cn/ is the Chinese edition
  const pages = listPages(PAGES, [...games.map((game) => game.id), "json", "cn"]);
  checkStatusPages(pages);
  const chinese = locale(CN.lang, { games, manifests });
  for (const entry of pages) {
    emitPage(entry, "global", "");
    emitPage(entry, "cn", CN.folder);
  }

  /** one page of one edition, written under `folder` */
  function emitPage(entry: Page, edition: Edition, folder: string) {
    const source = relative(SOURCE_DIR, entry.file);
    const html = pageIn(edition, expand(renderPage(entry.file, files, undefined, edition), games));
    if (!bootTag.test(html) || !coreSource.test(html)) {
      throw new Error(`${source}: _layout.html must name ${BOOT_ENTRY} and /${CORE_ENTRY}`);
    }

    if (entry.kind === "listing") {
      const [header, footer] = cutListing(html).map((half) => fill(squash(half)));
      emitFramePage(folder, header);
      if (!/<h1 id="?path"?[^>]*>$/.test(header)) {
        throw new Error(`${source}: the header must end with the open <h1 id=path>`);
      }
      emit(`${folder}nginx-before.html`, header);
      emit(`${folder}nginx-after.html`, footer);
      return;
    }
    emit(folder + entry.out, fill(withHeading(squash(html), source)));
  }

  /** The page of a frame on another page (src/embed) ends with the boot script, which hides whatever follows. In a
   *  whole listing the browser finds the files of the site before that script runs, and loads them for nothing. */
  function emitFramePage(folder: string, header: string) {
    const boot = `<script>${bootJs}</script>`;
    emit(`${folder}embed/nginx-before.html`, header.slice(0, header.indexOf(boot) + boot.length));
    emit(`${folder}embed/nginx-after.html`, "\n");
  }

  /** the page as the edition has it: the Chinese one translated and with its links under /cn/ */
  function pageIn(edition: Edition, html: string) {
    const page = edition === "cn" ? linksUnder(translateMarkup(html, chinese), CN.base) : html;
    return page.replace(
      /(<script type=application\/ld\+json>)([\s\S]*?)(<\/script>)/g,
      (_m, open: string, json: string, close: string) =>
        open + JSON.stringify(JSON.parse(json)) + close,
    );
  }

  const listing = { header: "nginx-before.html", footer: "nginx-after.html" };
  emit(MANIFEST, `${JSON.stringify(pagesManifest(pages, listing), null, 2)}\n`);
  for (const file of files) {
    ctx.addWatchFile(file);
  }
}

/** A folder's one heading is its path (src/core/seo.ts); a page without an <h1> of its own gets the
 *  hero title as its heading. */
function withHeading(page: string, source: string) {
  const html = page.includes("<h1")
    ? page
    : page.replace(
        /<div id=heroH1 role=heading aria-level=1 ([^>]*>[\s\S]*?)<\/div><p id=heroP/,
        "<h1 id=heroH1 $1</h1><p id=heroP",
      );
  if (html.split("<h1").length !== 2) {
    throw new Error(`${source}: needs exactly one <h1>`);
  }
  return html;
}
