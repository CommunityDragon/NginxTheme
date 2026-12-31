// An animated WebP out of still ones, which the browser writes. Such a file is a list of chunks: a name of four letters,
// a length and that many bytes. Each picture's own go into a chunk that says how long it stays.
import type { Size } from "./cutout.ts";

type Bytes = Uint8Array<ArrayBuffer>;

/** the chunks of a still picture that are the picture: its strength, and its colours in one of two ways */
const PICTURE_CHUNKS = new Set(["ALPH", "VP8 ", "VP8L"]);
/** the file moves, and one can see through it */
const MOVES_AND_IS_CLEAR = 0x12;
/** a picture takes the place of the last one, also where one can see through it */
const IN_ITS_PLACE = 0x02;

/** collects the pictures, which are all of one size */
export function createWebp({ width, height }: Size) {
  const frames: Blob[] = [];
  const size = [...threeBytes(width - 1), ...threeBytes(height - 1)];

  return {
    /** `gap` is how many ms it stays */
    add(still: Bytes, gap: number) {
      const head = Uint8Array.of(0, 0, 0, 0, 0, 0, ...size, ...threeBytes(gap), IN_ITS_PLACE);
      frames.push(new Blob(chunkOf("ANMF", head, ...pictureOf(still))));
    },
    done(): Blob {
      const start = Uint8Array.of(MOVES_AND_IS_CLEAR, 0, 0, 0, ...size);
      // no colour behind it, and it never stops
      const loop = new Uint8Array(6);
      const body = new Blob([...chunkOf("VP8X", start), ...chunkOf("ANIM", loop), ...frames]);
      const head = [nameOf("RIFF"), numberOf(body.size + 4), nameOf("WEBP")];
      return new Blob([...head, body], { type: "image/webp" });
    },
  };
}

/** the chunks of a still picture that go on */
function pictureOf(still: Bytes) {
  const view = new DataView(still.buffer, still.byteOffset, still.byteLength);
  const found: Bytes[] = [];
  // after "RIFF", the length and "WEBP"
  let at = 12;
  while (at + 8 <= still.length) {
    const name = String.fromCharCode(...still.subarray(at, at + 4));
    const length = view.getUint32(at + 4, true);
    const end = at + 8 + length + (length % 2);
    if (PICTURE_CHUNKS.has(name)) {
      found.push(still.subarray(at, end));
    }
    at = end;
  }
  if (found.length === 0) {
    throw new Error("a WebP without a picture");
  }
  return found;
}

/** its length is always even in the file */
function chunkOf(name: string, ...parts: Bytes[]) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  return [nameOf(name), numberOf(length), ...parts, new Uint8Array(length % 2)];
}

const nameOf = (name: string) => Uint8Array.from(name, (letter) => letter.charCodeAt(0));

const numberOf = (value: number) => Uint8Array.of(value, value >>> 8, value >>> 16, value >>> 24);

const threeBytes = (value: number) => [value & 0xff, (value >>> 8) & 0xff, value >>> 16];
