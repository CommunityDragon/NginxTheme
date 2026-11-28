// The version pill in the latest or pbe crumb (#pv). The last version known shows from the start
// (header/crumbs.ts writes it). When none is known, the crumb keeps room for one (the class "wt"),
// and gives that up if the version cannot be read. The current version replaces what was shown,
// once it is known. Called by main.ts with the crumbs' refit.
import { $ } from '../lib/dom.ts'
import { pagePatch } from '../lib/context.ts'
import { shortVersion, versionOf } from './version-of.ts'

/**
 * On latest and pbe, puts the version that the alias points at into the crumb.
 *
 * @param refit the crumbs' refit function (initCrumbs), called when the pill's text has changed
 */
export function initAliasPill(refit: (force?: boolean) => void) {
  if (pagePatch === 'latest' || pagePatch === 'pbe')
    versionOf(pagePatch).then(meta => {
      const pill = $('#pv')
      // still only the room that was kept (the crumbs wrote an invisible placeholder text, "00.00")
      const holdsRoom = pill.classList.contains('wt')

      // The version to show: the new one; with none, nothing (the room is given up) or what is
      // already there.
      const version = meta ? shortVersion(meta.v) : holdsRoom ? '' : pill.textContent
      if (version === pill.textContent && !holdsRoom) return

      pill.textContent = version
      pill.classList.remove('wt') // fades in (styles/listing/head.css)
      refit(true) // the text changed, so the crumbs have to fit again even at the same width
    })
}
