import type { Index, QueryResult } from '../shared/index-format.ts'
import { esc, findDir, longestToken, owner, path, tokenNames } from './lookup.ts'
import { alnum } from './text.ts'

/**
 * q:     space-separated terms are ANDed; the last one must match the name,
 *        the others anywhere in the path. "a/b": a folder ending in "a",
 *        child name starting with "b". "*" is a wildcard.
 * scope: folder inside the patch ("/game/assets"), "" for the whole patch.
 * regex: q is a regular expression tested against the full path.
 * Results are ranked exact > exact-before-extension > prefix > word start >
 * substring, folders before files, then path order.
 */
export function query(ix: Index, q: string, scope = '', limit = 300, regex = false): QueryResult {
  const t0 = performance.now()
  const {
    dirs,
    names: N,
    nameOff: O,
    nDirs,
    dirEnd,
    fileStart,
    itemParent,
    itemName,
    nameStart,
    nameItems,
  } = ix
  const root = scope ? findDir(dirs, scope) : 0
  if (root < 0) return { total: 0, res: [], ms: 0 }
  const lo = root
  const hi = dirEnd[root]
  const scoped = root > 0
  const fileLo = nDirs + fileStart[lo]
  const fileHi = nDirs + fileStart[hi]
  const B = Array.from({ length: 10 }, (): number[] => [])
  let total = 0
  const nameOf = (n: number) => N.slice(O[n], O[n + 1] - 1)
  // Items strictly inside the scope: folders lo+1..hi-1 and their files.
  const each = (f: (i: number) => void) => {
    for (let i = lo + 1; i < hi; i++) f(i)
    for (let i = fileLo; i < fileHi; i++) f(i)
  }
  const done = (err?: string): QueryResult => {
    const res: string[] = []
    for (const b of B) for (const i of b) if (res.length < limit) res.push(path(ix, i))
    return { total, res, ms: performance.now() - t0, err }
  }

  q = q.trim().toLowerCase()
  if (!q) return done()

  if (regex) {
    let re: RegExp
    try {
      re = new RegExp(q)
    } catch (e) {
      return done((e as Error).message)
    }
    const pre: string[] = []
    each(i => {
      if (
        !re.test(
          i < nDirs
            ? `${dirs[i].slice(1)}/`
            : `${(pre[itemParent[i]] ??= dirs[itemParent[i]].slice(1))}/${nameOf(itemName[i])}`,
        )
      )
        return
      total++
      const b = B[i < nDirs ? 0 : 1]
      if (b.length < limit) b.push(i)
    })
    return done()
  }

  const terms = q.split(/\s+/)
  const main = terms.pop() as string
  const cut = main.lastIndexOf('/')
  const head = cut < 0 ? '' : main.slice(0, cut)
  const tail = main.slice(cut + 1)
  const prefixOnly = cut >= 0
  const glob = tail.includes('*')
  const re = glob ? new RegExp(tail.split('*').map(esc).join('.*')) : null
  const tok = longestToken(tail)
  const pure = !glob && tok === tail // tail is one alnum run

  // Extra terms: bit k set = term k is not in the folder path, so it must be in the name.
  let dirMask: Uint8Array | null = null
  if (terms.length) {
    dirMask = new Uint8Array(nDirs)
    for (let d = lo; d < hi; d++) {
      let m = 0
      for (let k = 0; k < terms.length && k < 8; k++) if (!dirs[d].includes(terms[k])) m |= 1 << k
      dirMask[d] = m
    }
  }
  // Names containing each extra term, via the dictionary when the term is one token.
  const has = terms
    .slice(0, 8)
    .map(t => (longestToken(t) === t && t.length > 1 ? tokenNames(ix, t) : null))
  const nameMask = (n: number) => {
    let m = 0
    let s: string | undefined
    for (let k = 0; k < has.length; k++) {
      if (has[k] ? !has[k]![n] : !(s ??= nameOf(n)).includes(terms[k])) m |= 1 << k
    }
    return m
  }

  // Position of the match inside name n, or -1. known: n surely contains tok.
  const at = (n: number, known?: boolean) => {
    if (pure && known) {
      const p = N.indexOf(tail, O[n])
      return p >= 0 && p + tail.length < O[n + 1] ? p - O[n] : -1
    }
    const s = nameOf(n)
    if (!glob) return s.indexOf(tail)
    const m = re!.exec(s)
    return m ? m.index : -1
  }
  const tierOf = (n: number, p: number) => {
    const len = O[n + 1] - O[n] - 1
    if (len === tail.length) return 0
    if (p === 0) return N.charCodeAt(O[n] + tail.length) === 46 && !glob ? 1 : 2
    return alnum[N.charCodeAt(O[n] + p - 1)] ? 4 : 3
  }
  const add = (i: number, tier: number) => {
    total++
    const b = B[tier * 2 + (i < nDirs ? 0 : 1)]
    if (b.length < limit) b.push(i)
  }

  // Name n matched with position p: add its items.
  const filtered = scoped || dirMask
  const hit = (n: number, tier: number) => {
    if (prefixOnly && tier > 2) return
    const a = nameStart[n]
    const b = nameStart[n + 1]
    if (!filtered) {
      total += b - a
      for (let j = a; j < b; j++) {
        const i = nameItems[j]
        const bk = B[tier * 2 + (i < nDirs ? 0 : 1)]
        if (bk.length < limit) bk.push(i)
        else if (i >= nDirs) break
      }
      return
    }
    let nm = -1
    for (let j = a; j < b; j++) {
      const i = nameItems[j]
      const par = itemParent[i]
      if (par < lo || par >= hi) continue
      if (dirMask?.[par]) {
        if (nm < 0) nm = nameMask(n)
        if (dirMask[par] & nm) continue
      }
      add(i, tier)
    }
  }

  // "folder/name": children of folders whose path ends with "folder".
  if (head) {
    for (let d = lo; d < hi; d++) {
      if (!dirs[d].endsWith(head)) continue
      const kid = (i: number) => {
        const n = itemName[i]
        if (!N.startsWith(tail, O[n]) || (glob && at(n) !== 0)) return
        if (dirMask && dirMask[d] & nameMask(n)) return
        add(i, tierOf(n, 0))
      }
      for (let c = d + 1; c < dirEnd[d]; c = dirEnd[c]) kid(c)
      for (let i = nDirs + fileStart[d]; i < nDirs + fileStart[d + 1]; i++) kid(i)
    }
    return done()
  }

  const size = hi - lo + fileHi - fileLo
  if (scoped && (size < 30000 || tok.length < 2)) {
    // Small scope: just test every item in it.
    each(i => {
      const n = itemName[i]
      const p = at(n)
      if (p < 0 || (prefixOnly && p)) return
      if (dirMask && dirMask[itemParent[i]] & nameMask(n)) return
      add(i, tierOf(n, p))
    })
    return done()
  }

  if (tok.length >= 2) {
    // Dictionary scan: tokens containing tok -> union of their names.
    // Tokens equal to tok first, then starting with it, then the rest, so a
    // name is ranked by its best occurrence without searching inside it.
    const { dict, tokOff, postStart, post, stamp } = ix
    const cls: number[][] = [[], [], []]
    for (let x = dict.indexOf(tok); x >= 0; ) {
      const t = owner(tokOff, x)
      cls[tokOff[t + 1] - 1 - tokOff[t] === tok.length ? 0 : x === tokOff[t] ? 1 : 2].push(t)
      x = dict.indexOf(tok, tokOff[t + 1])
    }
    const g = ++ix.gen
    const L = tail.length
    const c0 = tail.charCodeAt(0)
    const starts = (n: number) => N.charCodeAt(O[n]) === c0 && N.startsWith(tail, O[n])
    for (let c = 0; c < 3; c++) {
      for (const t of cls[c]) {
        for (let j = postStart[t]; j < postStart[t + 1]; j++) {
          const n = post[j]
          if (stamp[n] === g) continue
          stamp[n] = g
          if (!pure) {
            const p = at(n, true)
            if (p >= 0) hit(n, tierOf(n, p))
          } else if (c === 0) {
            hit(
              n,
              O[n + 1] - O[n] - 1 === L
                ? 0
                : starts(n)
                  ? N.charCodeAt(O[n] + L) === 46
                    ? 1
                    : 2
                  : 3,
            )
          } else hit(n, c === 1 ? (starts(n) ? 2 : 3) : 4)
        }
      }
    }
    return done()
  }

  if (tail.length < 2 && !glob) return done() // one character over everything: too broad
  if (glob) {
    for (let n = 0; n < O.length - 1; n++) {
      const p = at(n)
      if (p >= 0) hit(n, tierOf(n, p))
    }
    return done()
  }
  // No alnum token (e.g. "_.") : scan the names text.
  for (let x = N.indexOf(tail); x >= 0; ) {
    const n = owner(O, x)
    if (x + tail.length < O[n + 1]) hit(n, tierOf(n, x - O[n]))
    x = N.indexOf(tail, O[n + 1])
  }
  return done()
}
