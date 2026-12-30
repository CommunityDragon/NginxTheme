// Memory that goes round. The worker fills a buffer and hands it to the page, which copies what is in it to the
// graphics card and sends it back. All buffers for the same use have the same size, so that any of them will do.

/** so many of a size are kept while nobody needs them */
const SPARE = 6;

export type Buffers = ReturnType<typeof createBuffers>;

export function createBuffers() {
  const spare = new Map<number, ArrayBuffer[]>();
  return {
    /** a buffer with whatever is still in it */
    take: (size: number) => spare.get(size)?.pop() ?? new ArrayBuffer(size),
    giveBack(buffer: ArrayBuffer) {
      const { byteLength: size } = buffer;
      const same = spare.get(size) ?? [];
      spare.set(size, same);
      if (same.length < SPARE) {
        same.push(buffer);
      } else {
        release(buffer);
      }
    },
  };
}

/** gives the memory of a buffer back at once, wherever the browser can do that. It cannot be used any more */
export function release(buffer: ArrayBuffer) {
  (buffer as ArrayBuffer & { transfer?(size: number): ArrayBuffer }).transfer?.(0);
}
