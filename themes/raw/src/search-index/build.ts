import type { Built } from '../shared/index-format.ts'
import { FORMAT } from './format.ts'
import { alnum, latin1 } from './text.ts'
import { U32 } from './u32.ts'
import { hashBack, Interner } from './intern.ts'

// The folder order: builder() sorts the folders by it, and findDir() searches them in it.
/** Sort key: "/" sorts below every other character, keeping subtrees together. */
export const dirKey = (p: string) => p.replaceAll('/', '\x01')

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
