// The version that latest and pbe are on now, as the browser has it stored (cd.ver, which extensions/ver
// writes).

/** the version of a patch ("lol/pbe"), "" when it is not known */
export function currentVersion(CD: CDGlobal, patch: string) {
  try {
    return (JSON.parse(CD.getStored("cd.ver") || "{}") as Record<string, string>)[patch] || "";
  } catch {
    return "";
  }
}
