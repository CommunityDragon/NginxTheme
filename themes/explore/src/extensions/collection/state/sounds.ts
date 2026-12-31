// Which of the game's lists of sounds is that of a thing. The lists say it with numbers for legends and arenas; a
// boom and a portal have their sounds in the same folder of the makers as their pictures.
import type { ListedSounds } from "../../../lib/sound-lists.ts";
import { soundListUrl } from "../../../lib/sounds-url.ts";
import { type ListedCollectible, makersFolder, SOUND_KINDS } from "../../../lib/tft-collection.ts";
import type { Kind } from "./address.ts";

/** the id of the list, undefined for a thing without sounds */
export function soundsIn(lists: ListedSounds[], kind: Kind, thing: ListedCollectible) {
  const folder = makersFolder(thing.picture ?? "");
  const own = lists.filter((list) => SOUND_KINDS[list.kind as keyof typeof SOUND_KINDS] === kind);
  const found =
    own.find(({ itemIds }) => itemIds?.includes(thing.itemId)) ??
    own.find(({ id }) => id === folder);
  return found?.id;
}

/** the page of a thing's sounds, undefined for a thing without any */
export function soundsOf(
  version: string,
  lists: ListedSounds[],
  kind: Kind,
  thing: ListedCollectible,
) {
  const id = soundsIn(lists, kind, thing);
  return id && soundListUrl(version, id);
}
