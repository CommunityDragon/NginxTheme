// The patch switcher (#version-menu-select, a select in the patch crumb): opens the same path in another patch,
// falling back up the tree if the path does not exist there. The list of patches is fetched on the
// first hover or focus, and cached in localStorage. Called by main.ts.
import { $ } from '../lib/dom.ts'
import { writeCache, readCache, HOUR_MS } from '../lib/cache.ts'
import { fetchJson, type Listing } from '../lib/net.ts'
import { isPatchName, pagePatch, pathSegments } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'

/** Sets up the patch crumb's switcher (#version-menu-select), on pages that have one. */
export function initPatchSwitcher() {
  const patchSelect = $('#version-menu-select') as HTMLSelectElement | null
  if (patchSelect) {
    /** Replaces the select's options with the patches, the current one selected. */
    const fillOptions = (patches: string[]) => {
      patchSelect.innerHTML = patches
        .map(patch => `<option${patch === pagePatch ? ' selected' : ''}>${patch}</option>`)
        .join('')
    }

    /** Fills the list from the cache when it is fresh (an hour), otherwise from the server. */
    const loadPatches = () => {
      const cachedPatches = readCache('patches', HOUR_MS)
      if (cachedPatches) return fillOptions(cachedPatches)

      fetchJson('/json/').then(
        (listing: Listing) => {
          // the root's folders that are patches (not the hashes and the like), in raw's order
          const patches = sortPatches(
            listing
              .filter(entry => entry.type === 'directory' && isPatchName(entry.name))
              .map(entry => entry.name),
          )
          writeCache('patches', patches)
          fillOptions(patches)
        },
        // On a failed fetch the select keeps what it has.
        () => {},
      )
    }

    // Show a cached list right away, however old (up to 30 days); the hover or focus below
    // refreshes it once it is more than an hour old.
    const oldPatches = readCache('patches', 30 * 24 * HOUR_MS)
    if (oldPatches) fillOptions(oldPatches)

    patchSelect.parentNode!.addEventListener('pointerenter', loadPatches, { once: true })
    patchSelect.addEventListener('focus', loadPatches, { once: true })

    // Go to the same path in the chosen patch. Ask the server (a HEAD request on the JSON
    // listing) whether the path exists there; if not, drop the last folder and ask again, until
    // one exists or only the patch is left.
    patchSelect.onchange = async () => {
      const remainingPath = pathSegments.slice(1)
      while (remainingPath.length) {
        const response = await fetch(`/json/${patchSelect.value}/${remainingPath.join('/')}/`, {
          method: 'HEAD',
        }).catch(() => ({}) as Partial<Response>)
        if (response.ok) break
        remainingPath.pop()
      }
      // keep the query string, which carries the sort
      location.href = `/${[patchSelect.value, ...remainingPath].join('/')}/${location.search}`
    }
  }
}
