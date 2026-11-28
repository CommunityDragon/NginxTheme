// What the search dialog is handed when it loads (search/search.ts init(ctx)): the patch and the
// folder this page is in, and how to list raw's patches.
import { dec } from '../lib/text.ts'
import { cache, cached, HOUR } from '../lib/cache.ts'
import { getJSON, type Listing } from '../lib/net.ts'
import { isPatch, patch, segs } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'
import type { SearchContext } from '../shared/search-context.ts'

/**
 * This page's search context. raw's patches come from /json/, cached for an hour; when /json/
 * cannot be read, the list cached in the last 30 days, or none.
 */
export function makeSearchContext(): SearchContext {
  return {
    patch: isPatch(patch) ? patch : 'latest',
    dir: isPatch(patch) ? segs.slice(1).map(dec).join('/') : '',
    patches: () => {
      const l = cached('patches', HOUR)
      if (l) return Promise.resolve(l)
      return getJSON('/json/').then(
        (j: Listing) => {
          const l = sortPatches(
            j.filter(e => e.type === 'directory' && isPatch(e.name)).map(e => e.name),
          )
          cache('patches', l)
          return l
        },
        () => cached('patches', 30 * 24 * HOUR) || [],
      )
    },
  }
}
