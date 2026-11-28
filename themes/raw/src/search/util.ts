// Helpers of the search dialog that read none of its state.
import { esc } from '../lib/icons.ts'

/** A touch screen, where focusing a field would bring up the keyboard. */
export const touch = () => matchMedia('(hover:none)').matches

/** Escape only when needed: most paths have nothing to escape. */
export const safe = (s: string) => (/[&<"]/.test(s) ? esc(s) : s)

/** Run f in a fresh task, after the browser has had a chance to handle input and paint. */
export const later = (f: () => void) => {
  const c = new MessageChannel()
  c.port1.onmessage = f
  c.port2.postMessage(0)
}

/** href for a path relative to the patch; encodeURI leaves these three alone. */
export const href = (p: string) => encodeURI(p).replace(/[#?&]/g, encodeURIComponent)

/** s as HTML, with the sorted ranges m (from marks()) in <mark>; a range that overlaps the one
 *  before it is skipped. */
export const hl = (s: string, m: [number, number][]) => {
  let o = ''
  let i = 0
  for (const [a, b] of m) {
    if (a < i) continue
    o += `${esc(s.slice(i, a))}<mark>${esc(s.slice(a, b))}</mark>`
    i = b
  }
  return o + esc(s.slice(i))
}
