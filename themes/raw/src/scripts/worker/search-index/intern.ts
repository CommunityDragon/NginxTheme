// String interning for the index builder (build.ts): every distinct file or folder name is stored
// once and gets a small sequential id. The names are kept as bytes in one growing buffer, each
// followed by '\n', so the finished buffer decodes straight into the `names` string of the stored
// index. Lookup is an open-addressing hash table keyed by
// FNV-1a hashes that the caller computes while it scans the bytes anyway.
import { latin1Decoder } from "./text.ts";
import { Uint32List } from "./u32.ts";

/**
 * The 32-bit FNV-1a hash of bytes source[start .. end), fed from the last byte to the first. The
 * builder scans each line from its end to find the last "/", so it hashes names in that order too;
 * anything else that looks a name up must hash it the same way.
 */
export const hashBackwards = (source: Uint8Array, start: number, end: number) => {
  let hash = 0x811c9dc5; // FNV-1a offset basis
  for (let i = end - 1; i >= start; i--) {
    hash = Math.imul(hash ^ source[i], 0x01000193); // FNV prime
  }
  return hash >>> 0;
};

/**
 * Interns byte strings: each distinct one gets the next id and is stored '\n'-terminated in
 * `bytes`.
 */
export class Interner {
  /** The hash table: 0 is an empty slot, otherwise the id of the string there plus one. */
  declare slots: Int32Array;
  /** id -> the hash the string was interned with, so lookups and growing skip rehashing. */
  declare hashes: Uint32List;
  /**
   * id -> where the string starts in `bytes`; offsets[id + 1] - 1 is its end (the '\n' after it).
   */
  declare offsets: Uint32List;
  /** Every string so far, each followed by '\n'. Only the first byteLength bytes are in use. */
  declare bytes: Uint8Array;
  /** How many bytes of `bytes` are in use. */
  declare byteLength: number;
  /** How many distinct strings there are, which is also the next id. */
  declare count: number;

  /** The hash table starts with 2^`tableBits` slots and doubles whenever it is half full. */
  constructor(tableBits: number) {
    this.slots = new Int32Array(1 << tableBits);
    this.hashes = new Uint32List();
    this.offsets = new Uint32List();
    this.offsets.push(0);
    this.bytes = new Uint8Array(1 << 20);
    this.byteLength = 0;
    this.count = 0;
  }

  /**
   * The id of bytes source[start .. end), interning them first if they are new. `hash` must be the
   * FNV-1a hash of those bytes, as hashBackwards() computes it.
   */
  id(source: Uint8Array, start: number, end: number, hash: number): number {
    const { slots, bytes } = this;
    const offsets = this.offsets.array;
    const hashes = this.hashes.array;
    const mask = slots.length - 1;
    let slot = hash & mask;

    // Linear probing: walk the slots from the hash's own until an empty one; each filled slot whose
    // hash and length match is compared byte by byte.
    for (let slotValue: number; (slotValue = slots[slot]); slot = (slot + 1) & mask) {
      const candidate = slotValue - 1;
      if (hashes[candidate] !== hash) {
        continue;
      }
      const candidateStart = offsets[candidate];
      if (offsets[candidate + 1] - 1 - candidateStart !== end - start) {
        continue;
      }
      let i = 0;
      while (i < end - start && bytes[candidateStart + i] === source[start + i]) {
        i++;
      }
      if (i === end - start) {
        return candidate;
      }
    }

    // Not found: the empty slot the probe stopped at takes the new string.
    const newId = this.count;
    this.count += 1;
    slots[slot] = newId + 1;
    this.hashes.push(hash);
    const newLength = this.byteLength + (end - start) + 1;
    if (newLength > this.bytes.length) {
      const grownBuffer = new Uint8Array(Math.max(newLength, this.bytes.length * 2));
      grownBuffer.set(this.bytes);
      this.bytes = grownBuffer;
    }
    this.bytes.set(source.subarray(start, end), this.byteLength);
    this.bytes[newLength - 1] = 10; // '\n' ends every string
    this.byteLength = newLength;
    this.offsets.push(newLength);

    // Keep the table at most half full, so probe runs stay short.
    if (this.count * 2 > slots.length) {
      this.grow();
    }
    return newId;
  }

  /** Doubles the hash table and puts every id back, using the stored hashes. */
  grow() {
    const slots = new Int32Array(this.slots.length * 2);
    const mask = slots.length - 1;
    const hashes = this.hashes.array;
    for (let id = 0; id < this.count; id++) {
      let slot = hashes[id] & mask;
      while (slots[slot]) {
        slot = (slot + 1) & mask;
      }
      slots[slot] = id + 1;
    }
    this.slots = slots;
  }

  /** Every interned string, each followed by '\n', as one string. */
  text() {
    return latin1Decoder.decode(this.bytes.subarray(0, this.byteLength));
  }
}
