// The order raw lists patches in.

/** Sorts patch names in place: "latest", then "pbe", then version numbers newest first. */
export function sortPatches(patches: string[]) {
  // The two aliases sort before every version; versions all share rank 0.
  const aliasRank = (patch: string) => (patch === 'latest' ? -2 : patch === 'pbe' ? -1 : 0)
  // "14.12" -> [14, 12], so versions compare as numbers, not text.
  const versionParts = (patch: string) => patch.split('.').map(Number)

  return patches.sort((a, b) => {
    const rankDifference = aliasRank(a) - aliasRank(b)
    if (rankDifference || aliasRank(a)) return rankDifference
    const [versionA, versionB] = [versionParts(a), versionParts(b)]
    return versionB[0] - versionA[0] || versionB[1] - versionA[1]
  })
}
