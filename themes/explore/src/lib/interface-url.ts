// The interface of League and of Teamfight Tactics in files (cdragon/interface/ below a patch of League): which
// versions have them, where they lie, and the addresses of the pages about them (src/extensions/interface).
import { byVersion } from "./versions.ts";

/** the first patch whose files say where the parts of a screen stand */
export const FIRST_PATCH = "12.12";

const NUMBERED = /^\d+\.\d+$/;

/** The patch of League that a version's interface lies in: "lol/latest" for tft/latest. The files tie the two together
 *  only for the newest version and the test server, so a TFT version with a number has none */
export function interfaceFolder(version: string) {
  const [game, channel = ""] = version.split("/");
  const isNow = channel === "latest" || channel === "pbe";
  if (game === "lol") {
    return isNow || (NUMBERED.test(channel) && byVersion(channel, FIRST_PATCH) >= 0) ? version : "";
  }
  return game === "tft" && isNow ? `lol/${channel}` : "";
}

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasInterface = (version: string) =>
  interfaceFolder(version) !== "" && !window.CD.disabledExtensions.interface;

/** where a file of it is: ("lol/latest", "screens/itemshop.json") */
export const interfaceFile = (folder: string, name: string) =>
  `/${folder}/cdragon/interface/${name}`;
