// The address of a champion's numbers (src/extensions/numbers), for the pages that link to them.

/** the channels that have them; a page of an older patch links to latest */
const CHANNELS = /^lol\/(?:latest|pbe)$/;

/** a champion's abilities worked out for any level and items: `alias` is its name in the files
 *  ("MonkeyKing") */
export const championNumbersUrl = (patch: string, alias: string) =>
  `/${CHANNELS.test(patch) ? patch : "lol/latest"}/?view=numbers&champion=${alias.toLowerCase()}`;
