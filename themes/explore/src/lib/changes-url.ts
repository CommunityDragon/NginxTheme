// The address of what patches changed (src/extensions/changes), for the pages that link to it.

import { tftFolder } from "./tft-old-sets.ts";
import { viewRoot } from "./view-root.ts";

/** everything patches did to a champion: `alias` is its name in the files ("MonkeyKing") */
export const championChangesUrl = (alias: string) =>
  `/lol/?view=changes&champion=${alias.toLowerCase()}`;

/** the folder of a version: "lol/16.24", "tft/19.2", and "lol/12.4" for Teamfight Tactics too */
export const folderOf = (game: string, version: string) =>
  game === "tft" ? tftFolder(version) : `${game}/${version}`;

/** whether the folder is another game's, so that the address has to say which game the page is about */
export const isGuestIn = (folder: string, game: string) => !folder.startsWith(`${game}/`);

/** the page of what a version changed, or with the `place` of a thing ("cards/06bc042") of what all of them did to
 *  that */
export function changesUrl(game: string, version: string, place = "") {
  const folder = folderOf(game, version);
  const guest = isGuestIn(folder, game) ? `&game=${game}` : "";
  return `${viewRoot(folder)}?view=changes${guest}${place && pickOf(game, place)}`;
}

/** the champions of these two are picked from a list of their own on that page */
const WITH_CHAMPIONS = /^(?:lol|tft)$/;

function pickOf(game: string, place: string) {
  const [kind, key] = place.split("/");
  const name = encodeURIComponent(key);
  return kind === "champions" && WITH_CHAMPIONS.test(game)
    ? `&champion=${name}`
    : `&of=${kind}/${name}`;
}
