// Small helpers for the search dialog. None of them read or change the search state
// (search-state.ts), so any module can use them.
import { escapeHtml } from '../shared/text.ts'

/**
 * Whether this is a touch screen (no hover). Focusing a field there brings up the on-screen
 * keyboard, so the search avoids moving focus after a tap.
 */
export const isTouchScreen = () => matchMedia('(hover:none)').matches

/** Escapes text for HTML only when it contains a special character. Most paths contain none. */
export const escapeIfNeeded = (text: string) => (/[&<"]/.test(text) ? escapeHtml(text) : text)

/**
 * Runs `callback` in a new task, after the browser has had a chance to handle input and paint.
 * A MessageChannel message is used rather than setTimeout(0), which browsers delay by at least
 * 4 ms once timeouts are nested.
 */
export const runInNewTask = (callback: () => void) => {
  const channel = new MessageChannel()
  channel.port1.onmessage = callback
  channel.port2.postMessage(0)
}

/**
 * Turns a path relative to the patch into the matching part of a URL. encodeURI leaves "#", "?"
 * and "&" alone, but in a file name they must be encoded too.
 */
export const pathToHref = (path: string) => encodeURI(path).replace(/[#?&]/g, encodeURIComponent)

/**
 * Returns `text` as escaped HTML, with each of the given character ranges wrapped in <mark>.
 *
 * @param ranges sorted [start, end) ranges, as observe.ts matchRanges() returns them. A range that
 *   starts inside the previous one is skipped.
 */
export const highlightHtml = (text: string, ranges: [number, number][]) => {
  let html = ''
  let position = 0
  for (const [start, end] of ranges) {
    if (start < position) continue
    const textBefore = escapeHtml(text.slice(position, start))
    const markedPart = escapeHtml(text.slice(start, end))
    html += `${textBefore}<mark>${markedPart}</mark>`
    position = end
  }
  return html + escapeHtml(text.slice(position))
}
