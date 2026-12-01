// raw's patches: which folder names are patches, the order they are listed in, and the list of
// them, fetched from raw's /json/ listing and cached in localStorage (cache.ts).
import { HOUR_MS, readCache, writeCache } from "./cache.ts";
import { fetchJson, type Listing } from "./net.ts";

/** The localStorage key of the cached patch list. */
const CACHE_KEY = "patches";

/** Whether a top-level folder name is a patch: "latest", "pbe" or a version such as "14.1". */
export const isPatchName = (folderName: string) => /^(latest|pbe|\d+\.\d+)$/.test(folderName);

/** Sorts patch names in place: "latest", then "pbe", then version numbers newest first. */
export function sortPatches(patches: string[]) {
  // The two aliases sort before every version; versions all share rank 0.
  const aliasRank = (patch: string) => {
    if (patch === "latest") {
      return -2;
    }
    if (patch === "pbe") {
      return -1;
    }
    return 0;
  };
  // "14.12" -> [14, 12], so versions compare as numbers, not text.
  const versionParts = (patch: string) => patch.split(".").map(Number);

  return patches.sort((left, right) => {
    const rankDifference = aliasRank(left) - aliasRank(right);
    if (rankDifference || aliasRank(left)) {
      return rankDifference;
    }
    const [leftVersion, rightVersion] = [versionParts(left), versionParts(right)];
    return rightVersion[0] - leftVersion[0] || rightVersion[1] - leftVersion[1];
  });
}

/**
 * The patch list cached in the last `maxAgeMs` (by default a month), or undefined. A stale list
 * is still useful to show at once, or when /json/ can't be read.
 */
export const cachedPatches = (maxAgeMs = 30 * 24 * HOUR_MS): string[] | undefined =>
  readCache(CACHE_KEY, maxAgeMs);

/**
 * raw's patches, newest first: the cached list if it is less than an hour old, otherwise the
 * root's folders that are patches (not the hashes and the like), fetched and cached. Rejects when
 * /json/ can't be read.
 */
export function loadPatches(): Promise<string[]> {
  const freshPatches = cachedPatches(HOUR_MS);
  if (freshPatches) {
    return Promise.resolve(freshPatches);
  }

  return fetchJson("/json/").then((listing: Listing) => {
    const patches = sortPatches(
      listing
        .filter((entry) => entry.type === "directory" && isPatchName(entry.name))
        .map((entry) => entry.name),
    );
    writeCache(CACHE_KEY, patches);
    return patches;
  });
}
