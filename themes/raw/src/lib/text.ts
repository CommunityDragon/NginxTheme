// Text helpers of the page.

/** decodeURIComponent(s), or s itself when it is not valid percent-encoding. */
export const dec = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
/** "1 file", "2,000 files": n in the reader's locale, then w, plural unless n is 1. */
export const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`
