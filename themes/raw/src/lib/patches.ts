// The order raw lists patches in.

/** latest, pbe, then versions newest first. */
export function sortPatches(l: string[]) {
  const rank = (p: string) => (p === 'latest' ? -2 : p === 'pbe' ? -1 : 0)
  const num = (p: string) => p.split('.').map(Number)
  return l.sort((a, b) => {
    const r = rank(a) - rank(b)
    if (r || rank(a)) return r
    const [x, y] = [num(a), num(b)]
    return y[0] - x[0] || y[1] - x[1]
  })
}
