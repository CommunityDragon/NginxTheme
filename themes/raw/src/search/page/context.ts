// What the search is handed when it loads (search/dialog/search.ts init()): the patch and folder
// this page is in, and a way to list raw's patches. main.ts makes it and passes it to the launcher.
import { safeDecode } from '../../lib/text.ts'
import { pagePatch, pathSegments } from '../../lib/context.ts'
import { cachedPatches, isPatchName, loadPatches } from '../../lib/patches.ts'
import type { SearchContext } from '../context.ts'

/**
 * This page's search context. Outside a patch, the search defaults to "latest" with no folder.
 *
 * The patch list is raw's (lib/patches.ts loadPatches). When /json/ can't be read, the list
 * cached in the last 30 days is used, or else an empty list.
 */
export function makeSearchContext(): SearchContext {
  return {
    patch: isPatchName(pagePatch) ? pagePatch : 'latest',
    dir: isPatchName(pagePatch) ? pathSegments.slice(1).map(safeDecode).join('/') : '',
    patches: () => loadPatches().catch(() => cachedPatches() ?? []),
  }
}
