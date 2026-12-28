// Makes the files the tests read: Riot's own don't belong in this repository.

/** collects a file's little-endian values */
export class ByteWriter {
  private readonly parts: Uint8Array[] = [];
  size = 0;

  add(bytes: ArrayBuffer | Uint8Array) {
    const run = new Uint8Array(bytes instanceof Uint8Array ? bytes.slice() : bytes);
    this.parts.push(run);
    this.size += run.length;
    return this;
  }

  bytes(...values: number[]) {
    return this.add(Uint8Array.from(values));
  }

  shorts(...values: number[]) {
    return this.add(Uint16Array.from(values).buffer);
  }

  words(...values: number[]) {
    return this.add(Uint32Array.from(values).buffer);
  }

  floats(...values: number[]) {
    return this.add(Float32Array.from(values).buffer);
  }

  text(value: string, size: number) {
    const field = new Uint8Array(size);
    field.set(new TextEncoder().encode(value));
    return this.add(field);
  }

  done(): ArrayBuffer {
    const file = new Uint8Array(this.size);
    let at = 0;
    for (const part of this.parts) {
      file.set(part, at);
      at += part.length;
    }
    return file.buffer;
  }
}
