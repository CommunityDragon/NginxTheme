// Names cut to fit. A long name loses the middle of its base (icons.ts label): its first part (.b)
// shows the whole characters that fit, then "…", and what is left of its room stays between the
// "…" and the rest of the name: a hair on one tile, most of a character on the next. So each first
// part is cut to what it shows, and the rest follows the "…" alike on every tile: when its cell is
// first laid out (near the screen, styles/listing/: content-visibility) and whenever the cell
// changes width, before either is painted.
import { L } from './state.ts'

/** Watches the name cells whose names are cut (enhance.ts observes each); made by initNames. */
export let fitNames: ResizeObserver

/** Makes fitNames, and fits every name again once a font has loaded. */
export function initNames() {
  let fitted = new WeakMap<Element, number>() // cell -> the width its name was cut for
  // Texts are measured in a box of their own beside the listing, in the names' font: measuring there
  // lays out that box alone, where measuring inside a name laid out the whole listing again (twice
  // for each screenful a scroll brings in: thousands of tiles in a big folder, a stutter). Each start
  // of a first part is measured on its own: Safari gives a part of a text no finer width than a
  // whole pixel, nor a right one for characters an ellipsis hides.
  const FONT = [
    'fontFamily',
    'fontSize',
    'fontStyle',
    'fontWeight',
    'fontStretch',
    'fontKerning',
    'fontFeatureSettings',
    'fontVariationSettings',
    'fontVariantLigatures',
    'fontVariantNumeric',
    'fontVariantCaps',
    'fontVariantEastAsian',
    'fontOpticalSizing',
    'fontSynthesis',
    'letterSpacing',
    'wordSpacing',
    'textRendering',
    'textTransform',
  ] as const
  const meter = document.createElement('div')
  meter.setAttribute('aria-hidden', 'true')
  meter.style.cssText =
    'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;contain:strict;pointer-events:none;white-space:pre;display:flex;flex-direction:column;align-items:flex-start'
  // the widths of each list of texts, in the font of the first part b
  const widths = (b: Element, lists: string[][]) => {
    const cs = getComputedStyle(b)
    for (const p of FONT) if (cs[p] != null) meter.style[p] = cs[p]
    const f = document.createDocumentFragment()
    const ss = lists.map(texts =>
      texts.map(
        t => (
          (f.appendChild(document.createElement('span')).textContent = t),
          f.lastChild as HTMLSpanElement
        ),
      ),
    )
    meter.append(f)
    if (!meter.isConnected) document.body.append(meter)
    const ws = ss.map(s => s.map(e => e.getBoundingClientRect().width))
    meter.textContent = ''
    return ws
  }
  fitNames = new ResizeObserver(es => {
    // the room each first part has: read as laid out, or, for one cut before (to another width),
    // once all of those are let out again
    const bs: HTMLElement[] = []
    const again: HTMLElement[] = []
    for (const {
      target: td,
      contentRect: { width },
    } of es) {
      if (!width || fitted.get(td) === width) continue
      fitted.set(td, width)
      const b = td.firstChild!.lastChild!.firstChild as HTMLElement
      if (b.childNodes.length !== 1) continue
      bs.push(b)
      if (b.style.maxWidth) again.push(b)
    }
    if (!bs.length) return
    const room = new Map<HTMLElement, number>()
    for (const b of bs) if (!b.style.maxWidth) room.set(b, b.getBoundingClientRect().width)
    for (const b of again) b.style.maxWidth = ''
    for (const b of again) room.set(b, b.getBoundingClientRect().width)
    const boxes = bs.map(b => room.get(b)!)
    // the whole first part and the "…", then each start of those too long
    const ws = widths(
      bs[0],
      bs.map(b => [b.textContent, '…']),
    )
    const long = bs.flatMap<[HTMLElement, number, number]>((b, i) =>
      ws[i][0] > boxes[i] + 0.01 ? [[b, boxes[i], ws[i][1]]] : [],
    )
    const pws = !long.length
      ? []
      : widths(
          long[0][0],
          long.map(([b]) => {
            const starts: string[] = []
            let t = ''
            for (const c of b.textContent) starts.push((t += c))
            starts.pop()
            return starts
          }),
        )
    long.forEach(([b, box, e], i) => {
      // the most characters that fit with the "…"
      const w = pws[i]
      let k = w.length
      while (k && w[k - 1] + e > box) k--
      b.style.maxWidth = `${(k && w[k - 1]) + e + 0.25}px`
    })
  })
  document.fonts?.addEventListener?.('loadingdone', () => {
    fitted = new WeakMap()
    for (const lb of L.table.querySelectorAll('td>a>.lb')) {
      fitNames.unobserve(lb.parentNode!.parentNode as Element)
      fitNames.observe(lb.parentNode!.parentNode as Element)
    }
  })
}
