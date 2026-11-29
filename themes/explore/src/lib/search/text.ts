// Names live in an "index space": one char per byte (x-user-defined), lowercased ASCII, so a
// string index is a byte offset. These convert to and from it, plus small buffer helpers.
import type { U8, U32 } from "./types.ts";

export const DEC = new TextDecoder("x-user-defined");
export const UTF = new TextDecoder();
export const HIGH = /[^\0-\x7f]/;
/** bytes -> string with string index == byte offset. x-user-defined is ~20x slower than the
 *  UTF-8 ASCII fast path in Chrome, so use it only when a byte >= 0x80 is present. */
export const dec = (b: Uint8Array): string => {
  const s = UTF.decode(b);
  return s.length === b.length && !HIGH.test(s) ? s : DEC.decode(b);
};
export const ENC = new TextEncoder();
/** inverse of dec() */
export const encInto = (s: string, out: Uint8Array, at: number) => {
  if (!HIGH.test(s)) ENC.encodeInto(s, out.subarray(at, at + s.length));
  else for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i) & 255;
};
export const CLS = new Uint8Array(256);
for (let b = 0; b < 256; b++)
  CLS[b] =
    b > 96 && b < 123
      ? b - 96
      : b > 47 && b < 58
        ? b - 21
        : b === 95
          ? 37
          : b === 45
            ? 38
            : b === 46
              ? 39
              : b === 32
                ? 40
                : 41 + (b % 23);

export const bnd = (c: number) => c === 95 || c === 45 || c === 46 || c === 32;
export const grow32 = (a: U32, need: number): U32 => {
  if (need <= a.length) return a;
  const r = new Uint32Array(Math.max(need, a.length * 2));
  r.set(a);
  return r;
};
export const grow8 = (a: U8, need: number): U8 => {
  if (need <= a.length) return a;
  const r = new Uint8Array(Math.max(need, a.length * 2));
  r.set(a);
  return r;
};

/** query text -> lowercase string in the same char space as the index */
export const encode = (s: string): string => {
  const b = new TextEncoder().encode(s);
  let r = "";
  for (const c of b)
    r += String.fromCharCode(
      c > 127 ? 0xf700 + c : c > 64 && c < 91 ? c | 32 : c,
    );
  return r;
};
/** index-space string (x-user-defined) -> real unicode string */
export const decodeOut = (s: string): string => {
  if (!/[-]/.test(s)) return s;
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
  return new TextDecoder().decode(b);
};
