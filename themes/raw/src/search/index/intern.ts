// String interning for the index builder (build.ts): every distinct file or folder name, and every
// distinct token, is stored once and gets a small sequential id. The strings are kept as bytes in
// one growing buffer, each followed by '\n', so the finished buffer decodes straight into the
// `names` and `dict` strings of the stored index. Lookup is an open-addressing hash table keyed by
// FNV-1a hashes that the caller computes while it scans the bytes anyway.
import { latin1Decoder } from './text.ts'
import { Uint32List } from './u32.ts'

/**
 * The 32-bit FNV-1a hash of bytes source[start .. end), fed from the last byte to the first. The
 * builder scans each line from its end to find the last "/", so it hashes names in that order too;
 * anything else that looks a name up must hash it the same way.
 */
export const hashBackwards = (source: Uint8Array, start: number, end: number) => {
  let hash = 0x811c9dc5 // FNV-1a offset basis
  for (let i = end - 1; i >= start; i--) hash = Math.imul(hash ^ source[i], 0x01000193) // FNV prime
  return hash >>> 0
}

/** Interns byte strings: each distinct one gets the next id and is stored '\n'-terminated in buf. */
export class Interner {
  /** slots: the hash table; 0 is an empty slot, otherwise the id of the string there plus one */
  declare slots: Int32Array
  /** hash: id -> the hash the string was interned with, so lookups and growing skip rehashing */
  declare hash: Uint32List
  /** off: id -> start of the string in buf; off[id + 1] - 1 is its end (the '\n' after it) */
  declare off: Uint32List
  /** buf: every string so far, each followed by '\n' (only the first `len` bytes are in use) */
  declare buf: Uint8Array
  /** len: how many bytes of buf are in use */
  declare len: number
  /** count: how many distinct strings there are, which is also the next id */
  declare count: number

  /** The hash table starts with 2^`tableBits` slots and doubles whenever it is half full. */
  constructor(tableBits: number) {
    this.slots = new Int32Array(1 << tableBits)
    this.hash = new Uint32List()
    this.off = new Uint32List()
    this.off.push(0)
    this.buf = new Uint8Array(1 << 20)
    this.len = 0
    this.count = 0
  }

  /**
   * The id of bytes source[start .. end), interning them first if they are new. `hash` must be the
   * FNV-1a hash of those bytes, as hashBackwards() computes it.
   */
  id(source: Uint8Array, start: number, end: number, hash: number): number {
    const { slots, buf } = this
    const offsets = this.off.a
    const hashes = this.hash.a
    const mask = slots.length - 1
    let slot = hash & mask

    // Linear probing: walk the slots from the hash's own until an empty one; each filled slot whose
    // hash and length match is compared byte by byte.
    for (let slotValue: number; (slotValue = slots[slot]); slot = (slot + 1) & mask) {
      const candidate = slotValue - 1
      if (hashes[candidate] !== hash) continue
      const candidateStart = offsets[candidate]
      if (offsets[candidate + 1] - 1 - candidateStart !== end - start) continue
      let i = 0
      while (i < end - start && buf[candidateStart + i] === source[start + i]) i++
      if (i === end - start) return candidate
    }

    // Not found: the empty slot the probe stopped at takes the new string.
    const newId = this.count++
    slots[slot] = newId + 1
    this.hash.push(hash)
    const newLength = this.len + (end - start) + 1
    if (newLength > this.buf.length) {
      const grownBuffer = new Uint8Array(Math.max(newLength, this.buf.length * 2))
      grownBuffer.set(this.buf)
      this.buf = grownBuffer
    }
    this.buf.set(source.subarray(start, end), this.len)
    this.buf[newLength - 1] = 10 // '\n' ends every string
    this.len = newLength
    this.off.push(newLength)

    // Keep the table at most half full, so probe runs stay short.
    if (this.count * 2 > slots.length) this.grow()
    return newId
  }

  /** Doubles the hash table and puts every id back, using the stored hashes. */
  grow() {
    const slots = new Int32Array(this.slots.length * 2)
    const mask = slots.length - 1
    const hashes = this.hash.a
    for (let id = 0; id < this.count; id++) {
      let slot = hashes[id] & mask
      while (slots[slot]) slot = (slot + 1) & mask
      slots[slot] = id + 1
    }
    this.slots = slots
  }

  /** Every interned string, each followed by '\n', as one string. */
  text() {
    return latin1Decoder.decode(this.buf.subarray(0, this.len))
  }
}
