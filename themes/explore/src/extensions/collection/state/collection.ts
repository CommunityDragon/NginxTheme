// The page's state as signals: which list or thing shows, its level, the filters, and what the files have about it.
import { batch, computed, effect } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { createListState } from "../../../lib/list-state";
import { COLLECTION, hasCollection, type ListedCollectible } from "../../../lib/tft-collection";
import { createVersionChoice } from "../../../lib/version-choice";
import {
  addressOf,
  FILTERS,
  type Filters,
  KINDS,
  type Kind,
  placeInAddress,
  STARS,
} from "./address";
import { createEnglish } from "./english";
import type { Lists, Look } from "./files";
import { createLibrary, levelWith } from "./library";
import { entriesOf, type Group, groupsOf } from "./lists";

export type CollectionState = ReturnType<typeof createCollection>;

/** everything of a version ("tft/latest") */
export function createCollection(version: string, t: Translate, ended: AbortSignal) {
  const library = createLibrary(version, t, ended);
  const isThere = hasCollection(version);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: COLLECTION,
      filters: FILTERS,
      filesOf: (kind) => (isThere ? [kind] : []),
      filesOfPage: () => [],
      entriesOf: (kind) =>
        entriesOf(kind, library.lists[kind].value, (of, look) => englishOf(of, look)),
      groupsOf,
    },
    ended,
  );
  const englishOf = createEnglish({ version, locale: library.locale, text: list.text }, ended);

  /** the part of the address for a level: the page starts with the lowest one */
  const partFor = ({ levels }: Look, level: ListedCollectible) =>
    level.key === levels[0].key ? "" : partOf(STARS, String(level.stars));

  /** the level that shows */
  const level = computed(() => {
    const levels = list.shown.value?.thing.levels ?? [];
    return (
      levels.find(({ stars }) => partOf(STARS, String(stars)) === list.part.value) ?? levels[0]
    );
  });

  // other pages ask with the key of a level, or with its number
  effect(() => {
    const { kind, key } = list.picks.value;
    const isUnknown = key !== "" && !list.shown.value;
    const found = isUnknown ? levelWith(library.lists[kind].value, key) : undefined;
    if (found) {
      batch(() => {
        list.picks.value = { kind, key: found.look.id };
        list.part.value = partFor(found.look, found.level);
      });
      list.writeAddress();
    }
  });

  return {
    ...library,
    ...list,
    ...createVersionChoice(version, hasCollection, list.writeAddress, ended),
    /** the version is older than the lists */
    isTooOld: !isThere,
    level,
    pickLevel(picked: ListedCollectible) {
      const look = list.shown.peek()?.thing;
      if (look) {
        list.pickPart(partFor(look, picked));
      }
    },
  };
}
