// The team planner's address (src/extensions/tftplan): #team=Ornn.Xayah.

/** a unit's name in it: "TFT18_Ornn", "DA_18_Ornn" and "DA_Ornn19" are all "Ornn" */
export const teamKey = (apiName: string, set: number | string) =>
  apiName.replace(new RegExp(`^(?:TFT\\d*|DA)_(?:\\d+_)?|${set}$`, "g"), "");

/** slots on the planner's board */
export const TEAM_SIZE = 10;

/** the planner of a version ("tft/latest") with some units on the board */
export const teamUrl = (version: string, keys: string[]) =>
  `/${version}/?view=tftplan#team=${keys.slice(0, TEAM_SIZE).join(".")}`;
