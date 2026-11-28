// The latest or pbe crumb's version (#pv). The last one known shows from the start
// (header/crumbs.ts); with none known, room is kept for it, given up if it cannot be read. The
// current one, once known, takes its place.
import { $ } from '../lib/dom.ts'
import { pagePatch } from '../lib/context.ts'
import { short, versionOf } from './version-of.ts'

/** On latest and pbe, puts the version they point at into the crumb; refit: the crumbs'. */
export function initAliasPill(refit: (force?: boolean) => void) {
  if (pagePatch === 'latest' || pagePatch === 'pbe')
    versionOf(pagePatch).then(m => {
      const pv = $('#pv')
      const wait = pv.classList.contains('wt')
      const v = m ? short(m.v) : wait ? '' : pv.textContent
      if (v === pv.textContent && !wait) return
      pv.textContent = v
      pv.classList.remove('wt') // fades in (styles/listing/head.css)
      refit(true)
    })
}
