// Which of the game's lists of sounds is that of a thing. The lists say it with numbers for legends and arenas; a
// boom and a portal have their sounds in the same folder of the makers as their pictures.
import { fileOf } from "../../../lib/file-library.ts";
import { askService } from "../../../lib/service.ts";
import { type ListedCollectible, makersFolder, SOUND_KINDS } from "../../../lib/tft-collection.ts";
import type { Kind } from "./address.ts";

/** a list of cdragon/sounds/index.json */
export interface ListedSounds {
  id: string;
  kind?: string;
  itemIds?: number[];
}

/** the id of the list, undefined for a thing without sounds */
export function soundsIn(lists: ListedSounds[], kind: Kind, thing: ListedCollectible) {
  const folder = makersFolder(thing.picture ?? "");
  const own = lists.filter((list) => SOUND_KINDS[list.kind as keyof typeof SOUND_KINDS] === kind);
  const found =
    own.find(({ itemIds }) => itemIds?.includes(thing.itemId)) ??
    own.find(({ id }) => id === folder);
  return found?.id;
}

/** the lists that were loaded, by their versions */
const asked = new Map<string, Promise<ListedSounds[]>>();

/** it goes on when the page of the thing is left: the next one needs it too */
const askIndex = (version: string) =>
  askService<{ lists: ListedSounds[] }>(
    fileOf(version, "sounds", "index"),
    new AbortController().signal,
  );

/** all lists of a version, once */
export function loadSoundLists(version: string) {
  const lists =
    asked.get(version) ??
    askIndex(version).then(
      (index) => index.lists,
      () => {
        // the next page asks again
        asked.delete(version);
        return [];
      },
    );
  asked.set(version, lists);
  return lists;
}
