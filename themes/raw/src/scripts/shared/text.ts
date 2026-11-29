// Small text helpers: decoding paths, counting words and escaping text for HTML.

/** decodeURIComponent, but returns the input unchanged when it is not valid percent-encoding. */
export const safeDecode = (encoded: string) => {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
};

/**
 * "1 file", "2,000 files": the count in the reader's locale, then the word, pluralised unless 1.
 */
export const plural = (count: number, word: string) =>
  `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`;

/** Escapes text for use in HTML content and double-quoted attributes. */
export const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
