// The team planner's address (src/extensions/tftplan): #team=Ornn.Xayah.

import { viewRoot } from "./view-root.ts";

/** a unit's name in it: "TFT18_Ornn", "DA_18_Ornn" and "DA_Ornn19" are all "Ornn" */
export const teamKey = (apiName: string, set: number | string) =>
  apiName.replace(new RegExp(`^(?:TFT\\d*|DA)_(?:\\d+_)?|${set}$`, "g"), "");

/** slots on the planner's board */
export const TEAM_SIZE = 10;

/** the planner of a version ("tft/latest") with some units on the board */
export const teamUrl = (version: string, keys: string[]) =>
  `${viewRoot(version)}?view=tftplan#team=${keys.slice(0, TEAM_SIZE).join(".")}`;

/** the team as the game writes it: "02", ten champions' numbers as three hexadecimal digits each
 *  (000 for an empty place), and the set */
export const teamCode = (numbers: number[], set: string) => {
  const places = Array.from({ length: TEAM_SIZE }, (_, place) => numbers[place] || 0);
  return `02${places.map((number) => number.toString(16).padStart(3, "0")).join("")}TFTSet${set}`;
};

/** the numbers and the set of such a code, null for any other text */
export function readTeamCode(text: string) {
  const found = /^02((?:[\da-f]{3})+)TFTSet(\d+)$/i.exec(text.trim());
  const numbers = found?.[1].match(/.{3}/g)?.map((digits) => Number.parseInt(digits, 16));
  return found && numbers ? { numbers: numbers.filter(Boolean), set: found[2] } : null;
}
