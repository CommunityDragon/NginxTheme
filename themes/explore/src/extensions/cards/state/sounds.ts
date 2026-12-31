// Where the sounds of a card, a guardian or a board are: a champion's are together with those of its other forms, the
// looks of a guardian share theirs.
import type { ListedSounds } from "../../../lib/sound-lists.ts";
import { soundListUrl } from "../../../lib/sounds-url.ts";
import type { Kind } from "./address.ts";
import type { Thing } from "./files.ts";

/** what the lists have the ids of, for each kind of page; a champion of The Path of Champions sounds like its card */
const FIELDS: Partial<Record<Kind, "cards" | "guardians" | "boards">> = {
  cards: "cards",
  champions: "cards",
  guardians: "guardians",
  boards: "boards",
};

export const hasSounds = (kind: Kind) => FIELDS[kind] !== undefined;

/** the page of a thing's sounds, undefined for a thing without any */
export function soundsOf(version: string, lists: ListedSounds[], kind: Kind, thing: Thing) {
  const field = FIELDS[kind];
  const id = "card" in thing ? thing.card : thing.id;
  const list = field && lists.find((one) => one[field]?.includes(id));
  if (!list) {
    return;
  }
  const url = soundListUrl(version, list.id);
  // the page starts with the first of the forms
  const isOther = id !== list.id && list.forms?.includes(id);
  return isOther ? `${url}&skin=${id}` : url;
}
