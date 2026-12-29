// The addresses of the numbers of champions, items, runes and augments (src/extensions/numbers), for
// the pages that link to them.

/** the channels that have them; a page of an older patch links to latest */
const CHANNELS = /^lol\/(?:latest|pbe)$/;

/** whether the patch has them and the visitor did not turn the page off */
export const hasNumbers = (patch: string) =>
  CHANNELS.test(patch) && !window.CD.disabledExtensions.numbers;

/** a champion's abilities worked out for any level and items: `alias` is its name in the files
 *  ("MonkeyKing") */
export const championNumbersUrl = (patch: string, alias: string) =>
  `/${CHANNELS.test(patch) ? patch : "lol/latest"}/?view=numbers&champion=${alias.toLowerCase()}`;

/** the id of an ability's card on its champion's page: the address may end in it */
export const abilityId = (slot: string) => `ability-${slot.toLowerCase()}`;
