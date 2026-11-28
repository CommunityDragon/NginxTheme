// Small text helpers.

/** decodeURIComponent, but returns the input unchanged when it is not valid percent-encoding. */
export const safeDecode = (encoded: string) => {
  try {
    return decodeURIComponent(encoded)
  } catch {
    return encoded
  }
}

/**
 * "1 file", "2,000 files": the count in the reader's locale, then the word, pluralised unless 1.
 */
export const plural = (count: number, word: string) =>
  `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`
