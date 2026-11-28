/** Growable list of uint32. */
export class U32 {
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
