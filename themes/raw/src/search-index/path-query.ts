import type { Index, PathQueryResult } from '../shared/index-format.ts'
import { esc, findDir, owner } from './lookup.ts'

/**
 * The old raw search: files whose full path matches, in tree order.
 * q:     space-separated terms are ANDed, each a case-insensitive substring of
 *        the path; "*" is a wildcard.
 * regex: q is one case-insensitive regular expression over the path.
 * Returns up to `limit` paths; total stops counting at `limit` for regexes
 * (capped: true), since every path has to be built to test one.
 */
export function pathQuery(
  ix: Index,
  q: string,
  scope = '',
  limit = 10000,
  regex = false,
): PathQueryResult {
  const t0 = performance.now()
  const { dirs, names: N, nameOff: O, nDirs, dirEnd, fileStart, itemParent, itemName } = ix
  const root = scope ? findDir(dirs, scope) : 0
  const out: PathQueryResult = { total: 0, res: [], ms: 0, capped: false }
  q = q.trim()
  if (root < 0 || !q) return out
  const lo = nDirs + fileStart[root]
  const hi = nDirs + fileStart[dirEnd[root]]
  const nameOf = (n: number) => N.slice(O[n], O[n + 1] - 1)
  const pre: string[] = new Array(nDirs) // folder path + "/", relative to the patch like the file list
  const full = (i: number) =>
    (pre[itemParent[i]] ??= itemParent[i] ? `${dirs[itemParent[i]].slice(1)}/` : '') +
    nameOf(itemName[i])
  const keep = (i: number) => out.res.length < limit && out.res.push(full(i))
  const done = () => ((out.ms = performance.now() - t0), out)

  if (regex) {
    let re: RegExp
    try {
      re = new RegExp(q, 'i')
    } catch (e) {
      return ((out.err = (e as Error).message), done())
    }
    for (let i = lo; i < hi; i++) {
      if (!re.test(full(i))) continue
      if (out.total === limit) return ((out.capped = true), done())
      out.total++
      keep(i)
    }
    return done()
  }

  // A term without "/" or "*" matches a file when it is in the folder path or
  // in the name: both are marked once up front, so the scan is two lookups.
  const plain: string[] = []
  const pattern: RegExp[] = []
  for (let t of q.toLowerCase().split(/\s+/)) {
    t = t.replace(/^\*+|\*+$/g, '') // unanchored anyway; a leading ".*" backtracks badly
    if (!t) continue
    // Pieces between "/" and "*" never span a "/", so they prefilter like plain terms.
    for (const piece of t.split(/[/*]/)) if (piece && piece !== t) plain.push(piece)
    if (/[/*]/.test(t)) pattern.push(new RegExp(t.split(/\*+/).map(esc).join('.*?')))
    else plain.push(t)
  }
  const marks = plain.map(t => {
    const d = new Uint8Array(nDirs)
    for (let k = 0; k < nDirs; k++) if (dirs[k].includes(t)) d[k] = 1
    const n = new Uint8Array(O.length - 1)
    for (let x = N.indexOf(t); x >= 0; ) {
      const k = owner(O, x)
      n[k] = 1
      x = N.indexOf(t, O[k + 1])
    }
    return [d, n]
  })
  for (let i = lo; i < hi; i++) {
    let ok = true
    for (const [d, n] of marks) if (!d[itemParent[i]] && !n[itemName[i]]) ok = false
    if (!ok) continue
    if (pattern.length) {
      const p = full(i)
      if (!pattern.every(re => re.test(p))) continue
    }
    out.total++
    keep(i)
  }
  return done()
}
