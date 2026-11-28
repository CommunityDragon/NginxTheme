// Search index: build + query. No DOM; shared by the worker and bench/.
//
// Every path in files.exported.txt becomes an "item": folders (every ancestor
// too) and files, each with a parent folder and a name. Queries match the
// *name*, so "characters" finds the folder instead of the 500k files below it.
//
// Layout (all typed arrays, so it stores in IndexedDB and loads instantly):
//  - folders are sorted by "path/", so a folder's subtree is the id range
//    [d, dirEnd[d]), and files are grouped by folder in that same order, so the
//    files of a subtree are one contiguous range too ("This folder" search).
//  - unique names live in one string N, name n = N[nameOff[n] .. nameOff[n+1]-1).
//  - a token dictionary (alnum runs of the names) maps to the names containing
//    them; a query scans the 600 KB dictionary instead of 17 MB of names.

import type { Built, Index, PathQueryResult, QueryResult } from './shared/index-format.ts'

export const FORMAT = 3

const alnum = new Uint8Array(256)
for (let c = 48; c < 58; c++) alnum[c] = 1
for (let c = 97; c < 123; c++) alnum[c] = 1

const latin1 = new TextDecoder('latin1')

/** Growable list of uint32. */
class U32 {
  declare a: Uint32Array
  declare n: number
  constructor(n = 1 << 16) {
    this.a = new Uint32Array(n)
    this.n = 0
  }
  push(v: number) {
    if (this.n === this.a.length) {
      const b = new Uint32Array(this.n * 2)
      b.set(this.a)
      this.a = b
    }
    this.a[this.n++] = v
  }
  done() {
    return this.a.slice(0, this.n)
  }
}

/** FNV-1a over src[a..b) walking backwards (lines are scanned from the end). */
const hashBack = (src: Uint8Array, a: number, b: number) => {
  let h = 0x811c9dc5
  for (let i = b - 1; i >= a; i--) h = Math.imul(h ^ src[i], 0x01000193)
  return h >>> 0
}

/** Interns byte strings; stores them '\n'-terminated in one buffer. */
class Interner {
  declare slots: Int32Array
  declare hash: U32
  declare off: U32
  declare buf: Uint8Array
  declare len: number
  declare count: number
  constructor(bits: number) {
    this.slots = new Int32Array(1 << bits)
    this.hash = new U32()
    this.off = new U32()
    this.off.push(0)
    this.buf = new Uint8Array(1 << 20)
    this.len = 0
    this.count = 0
  }
  /** h: hash of src[a..b), see hashBack(). */
  id(src: Uint8Array, a: number, b: number, h: number): number {
    const { slots, buf } = this
    const off = this.off.a
    const hs = this.hash.a
    const m = slots.length - 1
    let s = h & m
    for (let v: number; (v = slots[s]); s = (s + 1) & m) {
      const id = v - 1
      if (hs[id] !== h) continue
      const o = off[id]
      if (off[id + 1] - 1 - o !== b - a) continue
      let i = 0
      while (i < b - a && buf[o + i] === src[a + i]) i++
      if (i === b - a) return id
    }
    const id = this.count++
    slots[s] = id + 1
    this.hash.push(h)
    const need = this.len + (b - a) + 1
    if (need > this.buf.length) {
      const nb = new Uint8Array(Math.max(need, this.buf.length * 2))
      nb.set(this.buf)
      this.buf = nb
    }
    this.buf.set(src.subarray(a, b), this.len)
    this.buf[need - 1] = 10
    this.len = need
    this.off.push(need)
    if (this.count * 2 > slots.length) this.grow()
    return id
  }
  grow() {
    const slots = new Int32Array(this.slots.length * 2)
    const m = slots.length - 1
    const hs = this.hash.a
    for (let id = 0; id < this.count; id++) {
      let s = hs[id] & m
      while (slots[s]) s = (s + 1) & m
      slots[s] = id + 1
    }
    this.slots = slots
  }
  text() {
    return latin1.decode(this.buf.subarray(0, this.len))
  }
}

/** Sort key: "/" sorts below every other character, keeping subtrees together. */
const dirKey = (p: string) => p.replaceAll('/', '\x01')

/** Streaming builder: push(Uint8Array) chunks of files.exported.txt, then finish(). */
export function builder() {
  const dirId = new Map([['', 0]])
  const dirPath = ['']
  const dirParent = [0]
  const names = new Interner(20)
  const fDir = new U32(1 << 20)
  const fName = new U32(1 << 20)
  let carry = new Uint8Array(0)
  let last = new Uint8Array(512)
  let lastLen = -1
  let lastId = 0

  const dir = (p: string): number => {
    let id = dirId.get(p)
    if (id === undefined) {
      const parent = dir(p.slice(0, p.lastIndexOf('/')))
      id = dirPath.length
      dirId.set(p, id)
      dirPath.push(p)
      dirParent.push(parent)
    }
    return id
  }

  const line = (buf: Uint8Array, a: number, e: number) => {
    if (e > a && buf[e - 1] === 13) e--
    if (e <= a) return
    let c = e - 1
    let h = 0x811c9dc5
    for (let x: number; c >= a && (x = buf[c]) !== 47; c--) h = Math.imul(h ^ x, 0x01000193)
    const dl = c < a ? 0 : c - a
    let same = dl === lastLen
    for (let i = 0; same && i < dl; i++) same = last[i] === buf[a + i]
    if (!same) {
      if (dl > last.length) last = new Uint8Array(dl * 2)
      last.set(buf.subarray(a, a + dl))
      lastLen = dl
      lastId = dir(dl ? `/${latin1.decode(buf.subarray(a, a + dl))}` : '')
    }
    fDir.push(lastId)
    fName.push(names.id(buf, c + 1, e, h >>> 0))
  }

  return {
    push(chunk: Uint8Array) {
      let buf = chunk
      if (carry.length) {
        buf = new Uint8Array(carry.length + chunk.length)
        buf.set(carry)
        buf.set(chunk, carry.length)
      }
      let s = 0
      for (let e = buf.indexOf(10); e >= 0; e = buf.indexOf(10, s)) {
        line(buf, s, e)
        s = e + 1
      }
      carry = buf.slice(s)
    },
    finish(): Built {
      if (carry.length) line(carry, 0, carry.length)

      // Folders sorted by dirKey() so subtrees are contiguous id ranges.
      const nDirs = dirPath.length
      const order = dirPath
        .map((p, i) => `${dirKey(p)}\0${i}`)
        .sort()
        .map(k => +k.slice(k.lastIndexOf('\0') + 1))
      const remap = new Uint32Array(nDirs)
      for (let i = 0; i < nDirs; i++) remap[order[i]] = i
      const dirs = order.map(o => dirPath[o])
      const dirEnd = new Uint32Array(nDirs)
      for (let d = 0; d < nDirs; d++) dirEnd[d] = d + 1
      for (let d = nDirs - 1; d > 0; d--) {
        const p = remap[dirParent[order[d]]]
        if (dirEnd[d] > dirEnd[p]) dirEnd[p] = dirEnd[d]
      }

      // Items: folders 0..nDirs-1, then files grouped by (sorted) folder.
      const nFiles = fDir.n
      const nItems = nDirs + nFiles
      const itemParent = new Uint32Array(nItems)
      const itemName = new Uint32Array(nItems)
      itemName[0] = 0xffffffff
      const tmp = new Uint8Array(512)
      for (let d = 1; d < nDirs; d++) {
        const p = dirs[d]
        itemParent[d] = remap[dirParent[order[d]]]
        let l = 0
        for (let i = p.lastIndexOf('/') + 1; i < p.length; i++) tmp[l++] = p.charCodeAt(i)
        itemName[d] = names.id(tmp, 0, l, hashBack(tmp, 0, l))
      }
      const fileStart = new Uint32Array(nDirs + 1)
      const fd = fDir.a
      const fn = fName.a
      for (let k = 0; k < nFiles; k++) fileStart[remap[fd[k]] + 1]++
      for (let d = 0; d < nDirs; d++) fileStart[d + 1] += fileStart[d]
      const fill = fileStart.slice(0, nDirs)
      for (let k = 0; k < nFiles; k++) {
        const d = remap[fd[k]]
        const i = nDirs + fill[d]++
        itemParent[i] = d
        itemName[i] = fn[k]
      }

      // name -> items. Folders first since their ids are lower.
      const nNames = names.count
      const nameStart = new Uint32Array(nNames + 1)
      for (let i = 1; i < nItems; i++) nameStart[itemName[i] + 1]++
      for (let n = 0; n < nNames; n++) nameStart[n + 1] += nameStart[n]
      const nfill = nameStart.slice(0, nNames)
      const nameItems = new Uint32Array(nItems - 1)
      for (let i = 1; i < nItems; i++) nameItems[nfill[itemName[i]]++] = i

      // token -> names, from one pass over the names buffer.
      const toks = new Interner(17)
      const pTok = new U32(1 << 22)
      const pName = new U32(1 << 22)
      const seen = new U32(1 << 17)
      const nb = names.buf
      let n = 0
      let a = -1
      let h = 0
      for (let i = 0; i < names.len; i++) {
        const c = nb[i]
        if (alnum[c]) {
          if (a < 0) {
            a = i
            h = 0x811c9dc5
          }
          h = Math.imul(h ^ c, 0x01000193)
          continue
        }
        if (a >= 0) {
          const t = toks.id(nb, a, i, h >>> 0)
          if (t >= seen.n) seen.push(0)
          if (seen.a[t] !== n + 1) {
            seen.a[t] = n + 1
            pTok.push(t)
            pName.push(n)
          }
          a = -1
        }
        if (c === 10) n++
      }
      const nTok = toks.count
      const postStart = new Uint32Array(nTok + 1)
      for (let j = 0; j < pTok.n; j++) postStart[pTok.a[j] + 1]++
      for (let t = 0; t < nTok; t++) postStart[t + 1] += postStart[t]
      const pfill = postStart.slice(0, nTok)
      const post = new Uint32Array(pTok.n)
      for (let j = 0; j < pTok.n; j++) post[pfill[pTok.a[j]]++] = pName.a[j]

      return {
        v: FORMAT,
        dirs: dirs.join('\n'),
        names: names.text(),
        nameOff: names.off.done(),
        dict: toks.text(),
        tokOff: toks.off.done(),
        postStart,
        post,
        nDirs,
        dirEnd,
        fileStart,
        itemParent,
        itemName,
        nameStart,
        nameItems,
      }
    },
  }
}

/** Make a stored (structured-cloneable) index queryable. */
export function open(s: Built): Index {
  const nNames = s.nameOff.length - 1
  return { ...s, dirs: s.dirs.split('\n'), stamp: new Uint32Array(nNames), gen: 0 }
}

export function path(ix: Index, i: number): string {
  if (i < ix.nDirs) return `${ix.dirs[i].slice(1)}/`
  const n = ix.itemName[i]
  return `${ix.dirs[ix.itemParent[i]]}/${ix.names.slice(ix.nameOff[n], ix.nameOff[n + 1] - 1)}`.slice(1)
}

function findDir(dirs: string[], p: string) {
  let lo = 0
  let hi = dirs.length
  const k = dirKey(p)
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (dirKey(dirs[m]) < k) lo = m + 1
    else hi = m
  }
  return dirs[lo] === p ? lo : -1
}

/** Index of the last offset <= at. */
function owner(off: Uint32Array, at: number) {
  let a = 0
  let b = off.length - 2
  while (a < b) {
    const m = (a + b + 1) >> 1
    if (off[m] <= at) a = m
    else b = m - 1
  }
  return a
}

/** Marks (Uint8Array by name id) of the names containing alnum string t. */
function tokenNames(ix: Index, t: string) {
  const { dict, tokOff, postStart, post } = ix
  const mark = new Uint8Array(tokOff.length ? ix.nameOff.length - 1 : 0)
  for (let x = dict.indexOf(t); x >= 0; ) {
    const k = owner(tokOff, x)
    for (let j = postStart[k]; j < postStart[k + 1]; j++) mark[post[j]] = 1
    x = dict.indexOf(t, tokOff[k + 1])
  }
  return mark
}

const esc = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
const longestToken = (s: string) => s.split(/[^a-z0-9]+/).reduce((a, b) => (b.length > a.length ? b : a), '')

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
  const { dirs, names: N, nameOff: O, nDirs, dirEnd, fileStart, itemParent, itemName, nameStart, nameItems } = ix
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
      if (!re.test(i < nDirs ? `${dirs[i].slice(1)}/` : `${(pre[itemParent[i]] ??= dirs[itemParent[i]].slice(1))}/${nameOf(itemName[i])}`)) return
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
  const has = terms.slice(0, 8).map(t => (longestToken(t) === t && t.length > 1 ? tokenNames(ix, t) : null))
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
      // biome-ignore lint/complexity/useOptionalChain: kept as written so the built worker does not change
      if (dirMask && dirMask[par]) {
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
            hit(n, O[n + 1] - O[n] - 1 === L ? 0 : starts(n) ? (N.charCodeAt(O[n] + L) === 46 ? 1 : 2) : 3)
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

/**
 * The old raw search: files whose full path matches, in tree order.
 * q:     space-separated terms are ANDed, each a case-insensitive substring of
 *        the path; "*" is a wildcard.
 * regex: q is one case-insensitive regular expression over the path.
 * Returns up to `limit` paths; total stops counting at `limit` for regexes
 * (capped: true), since every path has to be built to test one.
 */
export function pathQuery(ix: Index, q: string, scope = '', limit = 10000, regex = false): PathQueryResult {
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
  const full = (i: number) => (pre[itemParent[i]] ??= itemParent[i] ? `${dirs[itemParent[i]].slice(1)}/` : '') + nameOf(itemName[i])
  const keep = (i: number) => out.res.length < limit && out.res.push(full(i))
  const done = () => ((out.ms = performance.now() - t0), out)

  if (regex) {
    let re: RegExp
    try {
      re = new RegExp(q, 'i')
    } catch (e) {
      return (out.err = (e as Error).message), done()
    }
    for (let i = lo; i < hi; i++) {
      if (!re.test(full(i))) continue
      if (out.total === limit) return (out.capped = true), done()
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
