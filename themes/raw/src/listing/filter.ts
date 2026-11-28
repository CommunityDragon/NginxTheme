// Filter: substring over names, applied on the next frame. Escape clears it (then leaves it), Enter
// opens the first row it shows.
import { $ } from '../lib/dom.ts'
import { plural } from '../lib/text.ts'
import { soon } from './band.ts'
import { ct, names, summary, up } from './read.ts'
import { L } from './state.ts'
import { measure } from './view.ts'

/** Hides the rows whose names do not hold what is typed in #fq, and counts those it shows (#ct). */
export function initFilter() {
  const fq = $<HTMLInputElement>('#fq')
  const nm = $('#nm')
  let frame = 0
  let last = ''
  fq.oninput = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const f = fq.value.trim().toLowerCase()
      if (f === last) return
      last = f
      let shown = 0
      let moved = false // a keystroke that shows the same rows leaves them where they are, laid out
      for (let i = 0; i < L.rows.length; i++) {
        const hide = !!f && !names[i].includes(f)
        if (L.rows[i].hidden !== hide) (L.rows[i].hidden = hide), (moved = true)
        if (!hide) shown++
      }
      if (up && up.hidden !== !!f) (up.hidden = !!f), (moved = true)
      measure()
      if (moved) (L.vis = null), soon()
      nm.hidden = shown > 0 || !L.rows.length
      ct.textContent = f ? `${shown.toLocaleString()} of ${plural(L.rows.length, 'item')}` : summary
    })
  }
  fq.onkeydown = e => {
    if (e.key === 'Escape' && fq.value) {
      e.stopPropagation()
      fq.value = ''
      ;(fq.oninput as () => void)()
    } else if (e.key === 'Escape') fq.blur()
    else if (e.key === 'Enter') {
      const r = L.rows.find(r => !r.hidden)
      if (r) location.href = r.cells[0].firstChild.href
    }
  }
}
