// The top-K of a query: ranking keys are rank * ID_SPAN + id, smallest first (see prepare() in
// ./query.ts for what the rank packs).

/** 2^22: room for a file or dir id in the low 22 bits of a key; above it, bit 22 = folder and
 *  the rest is the rank. Keys stay below 2^53, so plain doubles hold them exactly. */
export const ID_SPAN = 4194304;

/** the K smallest keys seen so far, sorted */
export class Top {
  keys: Float64Array;
  count = 0;
  limit: number;
  constructor(limit: number) {
    this.limit = limit;
    this.keys = new Float64Array(limit + 1);
  }
  /** Insert `key` if it is among the smallest K so far. */
  put(key: number): void {
    const keys = this.keys;
    const limit = this.limit;
    const count = this.count;
    if (count === limit && key >= keys[limit - 1]) {
      return;
    }

    let low = 0;
    let high = count;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (keys[mid] < key) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }

    keys.copyWithin(low + 1, low, count);
    keys[low] = key;
    if (count < limit) {
      this.count = count + 1;
    }
  }
  /** The K-th smallest key, the bar a new key must beat; Infinity until K are in. */
  kthKey(): number {
    return this.count === this.limit ? this.keys[this.limit - 1] : Number.POSITIVE_INFINITY;
  }
}
