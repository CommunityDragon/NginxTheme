// The lists that the sound page of a game has (cdragon/sounds/index.json), for the pages of the things that have one:
// which list is that of a thing is known only from there.
import { useEffect, useState } from "preact/hooks";
import { fileOf } from "./file-library.ts";
import { askService } from "./service.ts";
import { hasSoundLists } from "./sounds-url.ts";

/** what these pages need to know of a list */
export interface ListedSounds {
  id: string;
  kind?: string;
  /** the numbers of a little legend or an arena in League's client */
  itemIds?: number[];
  /** Runeterra's cards, and those of them that speak with a voice of their own; or its guardians or boards */
  cards?: string[];
  forms?: string[];
  guardians?: string[];
  boards?: string[];
}

/** the lists that were loaded, and those that are on their way, by their versions */
const known = new Map<string, ListedSounds[]>();
const asked = new Map<string, Promise<ListedSounds[]>>();

/** it goes on when the page of the thing is left: the next one needs it too */
const askIndex = (version: string) =>
  askService<{ lists: ListedSounds[] }>(
    fileOf(version, "sounds", "index"),
    new AbortController().signal,
  );

/** all lists of a version, once; none where they cannot be loaded, and then the next page asks again */
function loadSoundLists(version: string) {
  const lists =
    asked.get(version) ??
    askIndex(version).then(
      (index) => {
        known.set(version, index.lists);
        return index.lists;
      },
      () => {
        asked.delete(version);
        return [];
      },
    );
  asked.set(version, lists);
  return lists;
}

/** the lists of a version, undefined until they are known */
export function useSoundLists(version: string) {
  const [lists, setLists] = useState(hasSoundLists(version) ? known.get(version) : []);

  useEffect(() => {
    if (lists) {
      return;
    }
    const gone = new AbortController();
    loadSoundLists(version).then((loaded) => {
      if (!gone.signal.aborted) {
        setLists(loaded);
      }
    });
    return () => gone.abort();
  }, [version, lists]);

  return lists;
}
