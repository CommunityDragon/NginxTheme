// The addresses of the numbers of champions, items, runes and augments (src/extensions/numbers), for
// the pages that link to them.

import { viewRoot } from "./view-root.ts";

/** the patches that have them: 11.1 of January 2021 and all after it */
const PATCHES = /^lol\/(?:latest|pbe|1[1-9]\.\d+|[2-9]\d\.\d+)$/;

/** whether the patch has them and the visitor did not turn the page off */
export const hasNumbers = (patch: string) =>
  PATCHES.test(patch) && !window.CD.disabledExtensions.numbers;

/** a champion's abilities worked out for any level and items: `alias` is its name in the files
 *  ("MonkeyKing") */
export const championNumbersUrl = (patch: string, alias: string) =>
  `${viewRoot(PATCHES.test(patch) ? patch : "lol/latest")}?view=numbers&champion=${alias.toLowerCase()}`;

/** the numbers of an item or a rune: ("item", "3153") */
export const thingNumbersUrl = (kind: "item" | "rune", id: string) =>
  `/lol/?view=numbers&${kind}=${id}`;

/** the id of an ability's card on its champion's page: the address may end in it */
export const abilityId = (slot: string) => `ability-${slot.toLowerCase()}`;
