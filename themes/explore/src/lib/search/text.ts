// Names live in an "index space": one char per byte (x-user-defined), lowercased ASCII, so a
// string index is a byte offset. These convert to and from it, plus small buffer helpers.
import type { U8Array, U32Array } from "./types.ts";

/** One char per byte: 0x00-0x7f as is, 0x80-0xff as U+F780-U+F7FF. */
export const BYTE_DECODER = new TextDecoder("x-user-defined");
/** UTF-8, used when the bytes are all ASCII (then it equals BYTE_DECODER, and is faster). */
export const UTF8_DECODER = new TextDecoder();
/** Matches any char outside ASCII. */
export const NON_ASCII = /[^\0-\x7f]/;

/** bytes -> string with string index == byte offset. x-user-defined is ~20x slower than the
 *  UTF-8 ASCII fast path in Chrome, so use it only when a byte >= 0x80 is present. */
export const decodeBytes = (bytes: Uint8Array): string => {
  const text = UTF8_DECODER.decode(bytes);
  return text.length === bytes.length && !NON_ASCII.test(text) ? text : BYTE_DECODER.decode(bytes);
};

/** Encodes ASCII-only index strings back to bytes. */
export const UTF8_ENCODER = new TextEncoder();

/** Inverse of decodeBytes(): write `text` as bytes into `out` at `at`. */
export const encodeBytesInto = (text: string, out: Uint8Array, at: number) => {
  if (!NON_ASCII.test(text)) {
    UTF8_ENCODER.encodeInto(text, out.subarray(at, at + text.length));
  } else {
    for (let i = 0; i < text.length; i++) {
      out[at + i] = text.charCodeAt(i) & 255;
    }
  }
};

/**
 * Byte -> char class (6 bits) for the signature grams: a-z 1..26, 0-9 27..36, "_" 37, "-" 38,
 * "." 39, space 40, anything else 41..63 by byte % 23. Class 0 means "start of name". Names are
 * lowercased first, so A-Z never get here.
 */
export const CHAR_CLASS = new Uint8Array(256);

for (let byte = 0; byte < 256; byte++) {
  CHAR_CLASS[byte] = charClassOf(byte);
}

function charClassOf(byte: number) {
  if (byte > 96 && byte < 123) {
    return byte - 96;
  }
  if (byte > 47 && byte < 58) {
    return byte - 21;
  }
  if (byte === 95) {
    return 37;
  }
  if (byte === 45) {
    return 38;
  }
  if (byte === 46) {
    return 39;
  }
  if (byte === 32) {
    return 40;
  }
  return 41 + (byte % 23);
}

/** True for the bytes that end a word: "_", "-", "." and space. */
export const isWordBoundary = (byte: number) =>
  byte === 95 || byte === 45 || byte === 46 || byte === 32;

/** `array`, or a copy at least twice as long when it is shorter than `need`. */
export const grow32 = (array: U32Array, need: number): U32Array => {
  if (need <= array.length) {
    return array;
  }
  const grown = new Uint32Array(Math.max(need, array.length * 2));
  grown.set(array);
  return grown;
};

/** grow32() for bytes. */
export const grow8 = (array: U8Array, need: number): U8Array => {
  if (need <= array.length) {
    return array;
  }
  const grown = new Uint8Array(Math.max(need, array.length * 2));
  grown.set(array);
  return grown;
};

/** Query text -> lowercase string in the same char space as the index (UTF-8 bytes, each
 *  byte >= 0x80 mapped to U+F700 + byte as BYTE_DECODER does). */
export const encode = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let result = "";
  for (const byte of bytes) {
    result += String.fromCharCode(indexCharCode(byte));
  }
  return result;
};

/** a query byte in the index's char space: lowercase, and >= 0x80 at U+F700 + byte */
function indexCharCode(byte: number) {
  if (byte > 127) {
    return 0xf700 + byte;
  }
  if (byte > 64 && byte < 91) {
    return byte | 32;
  }
  return byte;
}

/** Index-space string (x-user-defined) -> real Unicode string. */
export const decodeOut = (text: string): string => {
  if (!/[-]/.test(text)) {
    return text;
  }
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 255;
  }
  return new TextDecoder().decode(bytes);
};
