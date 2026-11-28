// Patch switcher: same path in another patch, falling back up the tree if it
// doesn't exist there. The patch list is fetched on first hover and cached.
import { $ } from '../lib/dom.ts'
import { cache, cached, HOUR } from '../lib/cache.ts'
import { getJSON, type Listing } from '../lib/net.ts'
import { isPatch, patch, segs } from '../lib/context.ts'
import { sortPatches } from '../lib/patches.ts'

/** Sets up the patch crumb's switcher (#ps), where there is one. */
export function initPatchSwitcher() {
  const ps = $('#ps') as HTMLSelectElement | null
  if (ps) {
    const fill = (list: string[]) => {
      ps.innerHTML = list
        .map(p => `<option${p === patch ? ' selected' : ''}>${p}</option>`)
        .join('')
    }
    const load = () => {
      const l = cached('patches', HOUR)
      if (l) return fill(l)
      getJSON('/json/').then(
        (j: Listing) => {
          const l = sortPatches(
            j.filter(e => e.type === 'directory' && isPatch(e.name)).map(e => e.name),
          )
          cache('patches', l)
          fill(l)
        },
        () => {},
      )
    }
    const l = cached('patches', 30 * 24 * HOUR)
    if (l) fill(l)
    ps.parentNode!.addEventListener('pointerenter', load, { once: true })
    ps.addEventListener('focus', load, { once: true })
    ps.onchange = async () => {
      const rest = segs.slice(1)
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
