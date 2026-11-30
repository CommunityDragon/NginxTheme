// What the page hands the search dialog when it loads it: page/search-fields/search-fields.ts
// makes it (makeSearchContext), page/search-fields/load-search.ts passes it on, and the dialog
// receives it in init(context) (init.ts).
// The dialog imports only the type, so none of the page code below ends up in the search chunk.

import { pagePatch, pathSegments } from "../shared/page.ts";
import { cachedPatches, isPatchName, loadPatches } from "../shared/patches.ts";
import { safeDecode } from "../shared/text.ts";

/** The page's place in raw, as the search dialog needs it. */
export interface SearchContext {
  /** patch: the patch the page is in, or 'latest' outside one */
  patch: string;
  /**
   * dir: the folder inside the patch, decoded ('game/data'); '' at the patch's top or outside a
   * patch
   */
  dir: string;
  /** patches: raw's patches, newest first (cached for an hour) */
  patches(): Promise<string[]>;
}

/**
 * This page's search context. Outside a patch, the search defaults to "latest" with no folder.
 *
 * @param inFolder whether the page's path is a folder; a status page's is not (it is the path that
 *   failed), so its search has no folder, only the patch
 *
 * The patch list is raw's (shared/patches.ts loadPatches). When /json/ can't be read, the list
 * cached in the last 30 days is used, or else an empty list.
 */
export function makeSearchContext(inFolder = true): SearchContext {
  return {
    patch: isPatchName(pagePatch) ? pagePatch : "latest",
    dir: inFolder && isPatchName(pagePatch) ? pathSegments.slice(1).map(safeDecode).join("/") : "",
    patches: () => loadPatches().catch(() => cachedPatches() ?? []),
  };
}
