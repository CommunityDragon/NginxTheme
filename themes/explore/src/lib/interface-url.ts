// The interface of League and of Teamfight Tactics in files (cdragon/interface/ below a patch of League): which
// versions have them, and where they lie. The pages about them are in src/extensions/interface.

import { byVersion } from "./versions.ts";
import { viewRoot } from "./view-root.ts";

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

/** the page of a picture or a screen: ("lol/16.24", "screen", "itemshop"). An id has slashes, which an address can have
 *  after its question mark as they are */
export const interfacePageUrl = (version: string, kind: "picture" | "screen", id: string) =>
  `${viewRoot(version)}?view=interface&${kind}=${encodeURIComponent(id).replaceAll("%2F", "/")}`;

/** where a file of it is: ("lol/latest", "screens/itemshop.json") */
export const interfaceFile = (folder: string, name: string) =>
  `/${folder}/cdragon/interface/${name}`;
