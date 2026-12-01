// A growable array of unsigned 32-bit integers, used by the index builder for lists whose final
// length isn't known up front (one entry per file, per name...).

/** A growable list of uint32 values backed by a Uint32Array that doubles when it fills up. */
export class Uint32List {
  /** The backing array; only its first `length` entries are in use. */
  declare array: Uint32Array;
  /** How many values have been pushed. */
  declare length: number;

  /** `capacity` is the starting size of the backing array. */
  constructor(capacity = 1 << 16) {
    this.array = new Uint32Array(capacity);
    this.length = 0;
  }

  /** Appends `value`, doubling the backing array first when it is full. */
  push(value: number) {
    if (this.length === this.array.length) {
      const grown = new Uint32Array(this.length * 2);
      grown.set(this.array);
      this.array = grown;
    }
    this.array[this.length] = value;
    this.length += 1;
  }

  /** A copy of the values pushed so far, exactly `length` long. */
  done() {
    return this.array.slice(0, this.length);
  }
}
