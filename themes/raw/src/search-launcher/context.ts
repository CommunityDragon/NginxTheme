// What the search dialog is handed when it loads (search/search.ts init(ctx)): the patch and the
// folder this page is in, and how to list raw's patches.
import { safeDecode } from '../lib/text.ts'
import { writeCache, readCache, HOUR_MS } from '../lib/cache.ts'
import { fetchJson, type Listing } from '../lib/net.ts'
import { isPatchName, pagePatch, pathSegments } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'
import type { SearchContext } from '../shared/search-context.ts'

/**
 * This page's search context. raw's patches come from /json/, cached for an hour; when /json/
 * cannot be read, the list cached in the last 30 days, or none.
 */
export function makeSearchContext(): SearchContext {
  return {
    patch: isPatchName(pagePatch) ? pagePatch : 'latest',
    dir: isPatchName(pagePatch) ? pathSegments.slice(1).map(safeDecode).join('/') : '',
    patches: () => {
      const l = readCache('patches', HOUR_MS)
      if (l) return Promise.resolve(l)
      return fetchJson('/json/').then(
        (j: Listing) => {
          const l = sortPatches(
            j.filter(e => e.type === 'directory' && isPatchName(e.name)).map(e => e.name),
          )
          writeCache('patches', l)
          return l
        },
        () => readCache('patches', 30 * 24 * HOUR_MS) || [],
      )
    },
  }
}
