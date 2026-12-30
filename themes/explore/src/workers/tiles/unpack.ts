// Unpacks what is packed with raw deflate. A walk through a map unpacks many megabytes, and a browser would
// clean up behind it only now and then: the memory is given back at once, wherever the browser can do that.

/** the bytes, of which there are so many */
export async function inflate(packed: Uint8Array<ArrayBuffer>, size: number) {
  const { readable, writable } = new DecompressionStream("deflate-raw");
  const writer = writable.getWriter();
  // what goes wrong here goes wrong in reading, too
  writer.write(packed).catch(() => undefined);
  writer.close().catch(() => undefined);

  const out = new Uint8Array(size);
  const reader = readable.getReader();
  let filled = 0;
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    out.set(step.value, filled);
    filled += step.value.length;
    release(step.value.buffer);
  }
  if (filled !== size) {
    throw new RangeError(`${filled} bytes in place of ${size}`);
  }
  return out;
}

/** the same for a file that does not say how many there are */
export const inflateAll = (packed: ReadableStream<Uint8Array<ArrayBuffer>>) =>
  new Response(packed.pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();

/** gives the memory of a buffer back, which cannot be used any more */
export function release(buffer: ArrayBufferLike) {
  (buffer as ArrayBuffer & { transfer?(size: number): ArrayBuffer }).transfer?.(0);
}
