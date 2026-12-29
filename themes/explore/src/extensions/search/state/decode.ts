// The text behind the %20s of an address.

/** decodeURIComponent, or the text as is when it is malformed. Same as lib/rows decodeSafely
 *  (kept: sharing it would add a chunk) */
export const decodeSafely = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};
