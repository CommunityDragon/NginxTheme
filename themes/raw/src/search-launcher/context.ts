// What the search is handed when it loads (search/search.ts init()): the patch and folder this
// page is in, and a way to list raw's patches. main.ts makes it and passes it to the launcher.
import { safeDecode } from '../lib/text.ts'
import { writeCache, readCache, HOUR_MS } from '../lib/cache.ts'
import { fetchJson, type Listing } from '../lib/net.ts'
import { isPatchName, pagePatch, pathSegments } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'
import type { SearchContext } from '../shared/search-context.ts'

/**
 * This page's search context. Outside a patch, the search defaults to "latest" with no folder.
 *
 * The patch list comes from raw's /json/ listing and is cached for an hour. When /json/ can't be
 * read, the list cached in the last 30 days is used, or else an empty list.
 */
export function makeSearchContext(): SearchContext {
  return {
    patch: isPatchName(pagePatch) ? pagePatch : 'latest',
    dir: isPatchName(pagePatch) ? pathSegments.slice(1).map(safeDecode).join('/') : '',
    patches: () => {
      const cachedPatches = readCache('patches', HOUR_MS)
      if (cachedPatches) return Promise.resolve(cachedPatches)

      return fetchJson('/json/').then(
        (listing: Listing) => {
          // The top-level folders whose names are patches, newest first.
          const patches = sortPatches(
            listing
              .filter(entry => entry.type === 'directory' && isPatchName(entry.name))
              .map(entry => entry.name),
          )
          writeCache('patches', patches)
          return patches
        },
        () => readCache('patches', 30 * 24 * HOUR_MS) || [],
      )
    },
  }
}
