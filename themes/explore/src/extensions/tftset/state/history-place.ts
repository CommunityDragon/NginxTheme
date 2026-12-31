// Where the history of a champion, a trait, an item or an augment is among the changes (/changes/tft/history/), which
// say in its name of which set it was, as one of the same name comes back in later sets.
import { placeOf } from "../../../lib/changes/files.ts";
import { oldSetOf } from "../../../lib/tft-old-sets.ts";

/** "TFT6_Camille", "TFT11_2_Kayle" and "Set7b_Guild" from when the game was a part of League's client */
const OF_SET = /^(?:tft|set)(\d+b?)_(?:\d+_)?(.+)$/i;

/** "champions/camille6", "items/bfsword" of an old set ("lol/12.4"), "champions/elise19" of one with its own client */
export function historyPlace(version: string, kind: string, thing: { id: string; key: string }) {
  if (oldSetOf(version) === "") {
    return placeOf(kind, { key: thing.id.replace(/^DA_/i, "") });
  }
  // items and augments stay for many sets, and never had the number of one
  const hasSet = kind === "champions" || kind === "traits";
  return placeOf(kind, { key: hasSet ? thing.id.replace(OF_SET, "$2$1") : thing.key });
}
