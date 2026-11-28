// Rows in the order nginx gives for column c (N, S, M) and order o (A, D): folders first, then by
// the column, ties by name.
import { pathSegments } from '../lib/context.ts'
import { parseSize, parseNginxTime } from '../lib/format.ts'
import { names, tb } from './read.ts'
import { L } from './state.ts'
import type { Key, Row } from './types.ts'

/** each row's sort key, made by the first arrange; a sort reads from it which rows are folders */
export let keys: Map<Row, Key>
const cmp = (x: string | number, y: string | number) => (x < y ? -1 : x > y ? 1 : 0)

/** Puts L.rows (and names with them) in that order, in the table too. */
export const arrange = (c: string, o: string) => {
  // [folder, name, bytes, time] from the cells as nginx wrote them (kept in titles once enhanced)
  keys ??= new Map<Row, Key>(
    L.rows.map(r => {
      const [n, s, d] = r.cells
      const a = n.firstChild
      const t = d.title ? d.title.slice(0, -4) : d.textContent
      return [
        r,
        [
          +/\/(\?|$)/.test(a.getAttribute('href')!),
          (a.title || a.textContent).replace(/\/$/, ''),
          parseSize(s.title || s.textContent),
          t.length > 10 ? parseNginxTime(t) : 0,
        ],
      ]
    }),
  )
  const k = ({ N: 1, S: 2, M: 3 } as Record<string, number>)[c]
  const dir = o === 'D' ? -1 : 1
  const K = L.rows.map(r => keys.get(r)!)
  const idx = K.map((_, i) => i).sort(
    (i, j) => K[j][0] - K[i][0] || cmp(K[i][k], K[j][k]) * dir || cmp(K[i][1], K[j][1]),
  )
  const was = names.slice()
  L.rows = idx.map(i => L.rows[i])
  idx.forEach((i, n) => (names[n] = was[i]))
  const f = document.createDocumentFragment()
  for (const r of L.rows) f.append(r)
  // rows are not scroll anchors while they move, or the page would follow one of them
  L.table.style.overflowAnchor = 'none'
  tb.append(f)
  requestAnimationFrame(() => L.table.style.removeProperty('overflow-anchor'))
}

/**
 * nginx sorts by the exact bytes and seconds; the page has only what it shows ("29.1 KiB",
 * minutes), so a click breaks those ties by name. A listing nginx sorted by size or date gets the
 * same order, or a reload, a shared link or the back button would shuffle the rows a click put in
 * place.
 */
export function initArrange() {
  if (pathSegments.length && (L.C === 'S' || L.C === 'M')) arrange(L.C, L.O)
}
