// The top-K of a query: ranking keys are rank * SH + id, smallest first (see prepare() in
// ./query.ts for what the rank packs).

/** 2^22 ids; bit 22 = folder; the rest is the rank */
export const SH = 4194304;

/** the K smallest keys seen so far, sorted */
export class Top {
  keys: Float64Array;
  kn = 0;
  K: number;
  constructor(K: number) {
    this.K = K;
    this.keys = new Float64Array(K + 1);
  }
  put(k: number): void {
    const keys = this.keys;
    const K = this.K;
    const kn = this.kn;
    if (kn === K && k >= keys[K - 1]) return;
    let lo = 0;
    let hi = kn;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (keys[m] < k) lo = m + 1;
      else hi = m;
    }
    keys.copyWithin(lo + 1, lo, kn);
    keys[lo] = k;
    if (kn < K) this.kn = kn + 1;
  }
  kth(): number {
    return this.kn === this.K ? this.keys[this.K - 1] : Number.POSITIVE_INFINITY;
  }
}
