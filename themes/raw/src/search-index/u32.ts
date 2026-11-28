// A growable array of unsigned 32-bit integers, used by the index builder for lists whose final
// length isn't known up front (one entry per file, per name, per token posting...).

/** A growable list of uint32 values backed by a Uint32Array that doubles when it fills up. */
export class Uint32List {
  /** a: the backing array; only its first `n` entries are in use */
  declare a: Uint32Array
  /** n: how many values have been pushed */
  declare n: number

  /** `capacity` is the starting size of the backing array. */
  constructor(capacity = 1 << 16) {
    this.a = new Uint32Array(capacity)
    this.n = 0
  }

  /** Appends `value`, doubling the backing array first when it is full. */
  push(value: number) {
    if (this.n === this.a.length) {
      const grown = new Uint32Array(this.n * 2)
      grown.set(this.a)
      this.a = grown
    }
    this.a[this.n++] = value
  }

  /** A copy of the values pushed so far, exactly `n` long. */
  done() {
    return this.a.slice(0, this.n)
  }
}
