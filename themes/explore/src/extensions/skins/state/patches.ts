// The patches that things came in, and what a patch has.
import { type ChoiceName, FILTERS, type Kind } from "./address.ts";

/** in place of a patch: only on the test server, and in the game before our oldest files */
export const COMING = "pbe";
export const OLDER = "older";

/** a patch as a number to sort with: 1624 for "16.24". What comes is after all others, what is older before */
export function placeOf(since: string) {
  if (since === COMING) {
    return Number.POSITIVE_INFINITY;
  }
  if (since === OLDER) {
    return 0;
  }
  const [season, patch] = since.split(".").map(Number);
  return season * 100 + patch;
}

/** 16.1 was the first patch of 2026 */
export const yearOf = (since: string) => String(2010 + Math.floor(placeOf(since) / 100));

/** the channels are newer than every number */
const numberOf = (version: string) => {
  const [, patch] = version.split("/");
  return /^\d/.test(patch) ? placeOf(patch) : Number.POSITIVE_INFINITY;
};

/** the first patch whose files have a kind; the others were there from the start */
const FIRST: Partial<Record<Kind, number>> = {
  icons: 702,
  emotes: 717,
  lines: 720,
  banners: 723,
  trophies: 810,
  finishers: 1424,
};

const OLDEST = 701;

export const hasKind = (version: string, kind: Kind) =>
  numberOf(version) >= (FIRST[kind] ?? OLDEST);

/** the patch of the oldest list that says what is there: what that one has can be older. The banners of the
 *  profile came after those of Clash, and the lines had other numbers at first */
const OLDEST_LISTS: Partial<Record<Kind, string>> = {
  icons: "7.2",
  lines: "7.23",
  banners: "13.1",
};

export const oldestList = (kind: Kind) => OLDEST_LISTS[kind] ?? "7.1";

/** before it the client had no signs for how rare a skin is */
const FIRST_GEMS = 709;

export const hasGems = (version: string) => numberOf(version) >= FIRST_GEMS;

/** what a list of the patch can be narrowed down by: its skins may have no lines and no rarity yet */
export const filtersIn = (version: string, kind: Kind) =>
  FILTERS[kind].filter((name): name is ChoiceName => {
    if (name === "own") {
      return false; // it has chips
    }
    if (name === "theme") {
      return hasKind(version, "lines");
    }
    return name !== "rarity" || hasGems(version);
  });

/** the first patch whose files say it about a skin. Nearly all of them have effects of their own, so that is nothing to
 *  look for */
const FIRST_OWN = { voice: 802, recall: 907, animations: 907, sounds: 802 };

/** what a skin can have of its own, as far as the files of the patch say it */
export const ownKindsIn = (version: string) =>
  Object.entries(FIRST_OWN)
    .filter(([, first]) => numberOf(version) >= first)
    .map(([kind]) => kind);

/** the patches before it have no models to look at (extensions/model has the same) */
const FIRST_MODELS = 1012;

export const hasModels = (version: string) => numberOf(version) >= FIRST_MODELS;

/** the .glb of a skin or a chroma, which the server makes from what a patch has. Before 9.7 that is nothing */
const FIRST_MODEL_FILES = 907;

export const modelFile = (version: string, id: string) =>
  numberOf(version) >= FIRST_MODEL_FILES ? `cdragon/models/${id}.glb` : undefined;
