// An animated PNG out of still ones, for a browser that writes no WebP. A PNG is a list of chunks: a length, a name of
// four letters, that many bytes and a checksum. Programs that know nothing of the animation show the first picture.
import { checksum } from "../checksum.ts";
import type { Size } from "./cutout.ts";

type Bytes = Uint8Array<ArrayBuffer>;

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
/** the times are parts of a second */
const MS_IN_SECOND = 1000;

/** collects the pictures, which are all of one size */
export function createApng({ width, height }: Size) {
  const frames: Blob[] = [];
  let header: Bytes | undefined;
  /** the chunks that make it move are counted */
  let number = 0;
  const next = () => {
    number += 1;
    return number - 1;
  };

  return {
    /** `gap` is how many ms it stays */
    add(still: Bytes, gap: number) {
      const chunks = chunksOf(still);
      const own = chunks.find(({ name }) => name === "IHDR")?.bytes;
      header ??= own;
      if (!own || header?.some((byte, i) => byte !== own[i])) {
        throw new Error("the pictures are not of one kind");
      }

      const isFirst = frames.length === 0;
      const place = [...numberOf(next()), ...numberOf(width), ...numberOf(height)];
      // in the upper left corner, and in the place of the last one, also where one can see through it
      const time = [
        ...new Uint8Array(8),
        gap >>> 8,
        gap & 0xff,
        MS_IN_SECOND >>> 8,
        MS_IN_SECOND & 0xff,
        0,
        0,
      ];
      const data = chunks
        .filter(({ name }) => name === "IDAT")
        .flatMap(({ bytes }) =>
          isFirst ? chunkOf("IDAT", bytes) : chunkOf("fdAT", numberOf(next()), bytes),
        );
      frames.push(new Blob([...chunkOf("fcTL", Uint8Array.from([...place, ...time])), ...data]));
    },
    done(): Blob {
      // it never stops
      const moves = chunkOf("acTL", numberOf(frames.length), numberOf(0));
      const start = [SIGNATURE, ...chunkOf("IHDR", header ?? new Uint8Array(0)), ...moves];
      return new Blob([...start, ...frames, ...chunkOf("IEND")], { type: "image/png" });
    },
  };
}

function chunksOf(file: Bytes) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks: { name: string; bytes: Bytes }[] = [];
  let at = SIGNATURE.length;
  while (at + 12 <= file.length) {
    const start = at + 8;
    const end = start + view.getUint32(at);
    const name = String.fromCharCode(...file.subarray(at + 4, start));
    chunks.push({ name, bytes: file.subarray(start, end) });
    at = end + 4;
  }
  return chunks;
}

function chunkOf(name: string, ...parts: Bytes[]): Bytes[] {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const named = new Uint8Array(4 + length);
  named.set(Uint8Array.from(name, (letter) => letter.charCodeAt(0)));
  let at = 4;
  for (const part of parts) {
    named.set(part, at);
    at += part.length;
  }
  return [numberOf(length), named, numberOf(checksum(named))];
}

const numberOf = (value: number) => Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value);
