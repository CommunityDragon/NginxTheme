// The address of the voice lines and sounds (src/extensions/sounds), for the pages that link to them, and
// what has them.

import { numberOf } from "./valorant.ts";
import { viewRoot } from "./view-root.ts";

/** the channels of League that always have them; a page of an older patch links to latest */
const CHANNELS = /^lol\/(?:latest|pbe)$/;

/** the page with a skin's voice lines: `alias` is the champion's ("Ahri"), `skinId` the skin's (103014) */
export function soundsUrl(patch: string, alias: string, skinId = 0) {
  const skin = skinId % 1000;
  return `${viewRoot(CHANNELS.test(patch) ? patch : "lol/latest")}?view=sounds&champion=${alias.toLowerCase()}${skin ? `&skin=${skin}` : ""}`;
}

/** the games with files that list the sounds of each version; Runeterra's have been in a form that browsers play
 *  since 6.11 */
const LISTED =
  /^(?:val\/(?:latest|\d+\.\d+\.\d+\.\d+)|2xko\/(?:latest|\d+\.\d+\.\d+)|tft\/(?:latest|pbe|\d+\.\d+)|lor\/(?:latest|6\.1[1-9]\.\d+|[7-9]\.\d+\.\d+|\d{2,}\.\d+\.\d+))$/;

/** versions that came without names or without sounds */
const WITHOUT_LISTS = ["val/11.00.00.3635925", "2xko/1.0.1"];

/** the first version of VALORANT with its recordings among its files: 7.06 */
const FIRST_OF_VALORANT = 706;

/** whether the version ("val/latest") has them and the visitor did not turn the page off */
export const hasSoundLists = (version: string) =>
  LISTED.test(version) &&
  !WITHOUT_LISTS.includes(version) &&
  numberOf(version) >= FIRST_OF_VALORANT &&
  !window.CD.disabledExtensions.sounds;

/** the page of a list: an agent, a fighter, a champion or a card by the id in the files, a little legend or an
 *  arena by its number */
export const soundListUrl = (version: string, id: string | number) =>
  `${viewRoot(version)}?view=sounds&list=${id}`;

/** All skins of a weapon share a file. */
export function weaponSoundsUrl(version: string, weapon: string, skin?: string) {
  const list = soundListUrl(version, `effects_weapon_${weapon}`);
  return skin ? `${list}&skin=${encodeURIComponent(skin)}` : list;
}

export function abilitySoundsUrl(version: string, agent: string, slot: string) {
  return `${soundListUrl(version, agent)}&kind=effects&moment=slot_${encodeURIComponent(slot)}`;
}
