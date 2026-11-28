// Patch switcher: same path in another patch, falling back up the tree if it
// doesn't exist there. The patch list is fetched on first hover and cached.
import { $ } from '../lib/dom.ts'
import { writeCache, readCache, HOUR_MS } from '../lib/cache.ts'
import { fetchJson, type Listing } from '../lib/net.ts'
import { isPatchName, pagePatch, pathSegments } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'

/** Sets up the patch crumb's switcher (#ps), where there is one. */
export function initPatchSwitcher() {
  const ps = $('#ps') as HTMLSelectElement | null
  if (ps) {
    const fill = (list: string[]) => {
      ps.innerHTML = list
        .map(p => `<option${p === pagePatch ? ' selected' : ''}>${p}</option>`)
        .join('')
    }
    const load = () => {
      const l = readCache('patches', HOUR_MS)
      if (l) return fill(l)
      fetchJson('/json/').then(
        (j: Listing) => {
          const l = sortPatches(
            j.filter(e => e.type === 'directory' && isPatchName(e.name)).map(e => e.name),
          )
          writeCache('patches', l)
          fill(l)
        },
        () => {},
      )
    }
    const l = readCache('patches', 30 * 24 * HOUR_MS)
    if (l) fill(l)
    ps.parentNode!.addEventListener('pointerenter', load, { once: true })
    ps.addEventListener('focus', load, { once: true })
    ps.onchange = async () => {
      const rest = pathSegments.slice(1)
      while (rest.length) {
        const r = await fetch(`/json/${ps.value}/${rest.join('/')}/`, { method: 'HEAD' }).catch(
          () => ({}) as Partial<Response>,
        )
        if (r.ok) break
        rest.pop()
      }
      location.href = `/${[ps.value, ...rest].join('/')}/${location.search}`
    }
  }
}
