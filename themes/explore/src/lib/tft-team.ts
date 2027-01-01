// The team planner's address (src/extensions/tftplan): #team=Ornn.Xayah, with &group=Collab when the units
// that get that trait in a match are on the board.

import { viewRoot } from "./view-root.ts";

/** a unit's name in it: "TFT18_Ornn", "DA_18_Ornn" and "DA_Ornn19" are all "Ornn" */
export const teamKey = (apiName: string, set: number | string) =>
  apiName.replace(new RegExp(`^(?:TFT\\d*|DA)_(?:\\d+_)?|${set}$`, "g"), "");

/** slots on the planner's board */
export const TEAM_SIZE = 10;

/** the part of the address that says which units are on the board; `group` is the key of a trait that a
 *  group of them gets in a match */
export const teamHash = (keys: string[], group = "") =>
  `#team=${keys.slice(0, TEAM_SIZE).join(".")}${group && `&group=${group}`}`;

/** the planner of a version ("tft/latest") with some units on the board */
export const teamUrl = (version: string, keys: string[], group?: string) =>
  `${viewRoot(version)}?view=tftplan${teamHash(keys, group)}`;

/** the team as the game writes it: "02", ten champions' numbers as three hexadecimal digits each
 *  (000 for an empty place), and the set */
export const teamCode = (numbers: number[], set: string) => {
  const places = Array.from({ length: TEAM_SIZE }, (_, place) => numbers[place] || 0);
  return `02${places.map((number) => number.toString(16).padStart(3, "0")).join("")}TFTSet${set}`;
};

const TEAM_CODE = new RegExp(`^02((?:[\\da-f]{3}){1,${TEAM_SIZE}})TFTSet(\\d+)$`, "i");

/** the numbers and the set of such a code, null for any other text */
export function readTeamCode(text: string) {
  const found = TEAM_CODE.exec(text.trim());
  const numbers = found?.[1].match(/.{3}/g)?.map((digits) => Number.parseInt(digits, 16));
  return found && numbers ? { numbers: numbers.filter(Boolean), set: found[2] } : null;
}
