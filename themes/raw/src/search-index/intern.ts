import { latin1 } from './text.ts'
import { U32 } from './u32.ts'

/** FNV-1a over src[a..b) walking backwards (lines are scanned from the end). */
export const hashBack = (src: Uint8Array, a: number, b: number) => {
  let h = 0x811c9dc5
  for (let i = b - 1; i >= a; i--) h = Math.imul(h ^ src[i], 0x01000193)
  return h >>> 0
}

/** Interns byte strings; stores them '\n'-terminated in one buffer. */
export class Interner {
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
