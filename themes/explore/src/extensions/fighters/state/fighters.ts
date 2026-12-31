// The page's state as signals: which list or thing shows, the filters, what the files have about it, and
// which video plays.
import { batch, effect, signal } from "@preact/signals";
import { createListState } from "../../../lib/list-state";
import { hasFighters } from "../../../lib/two-xko";
import { createVersionChoice } from "../../../lib/version-choice";
import {
  addressOf,
  FILTERS,
  type Filters,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
  type ThingKind,
} from "./address";
import type { Lists } from "./files";
import { createFrames } from "./frames";
import { createLibrary } from "./library";
import { areAlike, entriesOf, filesOf, foundIn, type Group, groupsOf } from "./lists";

export type FightersState = ReturnType<typeof createFighters>;

/** what a fighter's page shows besides */
const FOR_FIGHTER: ThingKind[] = ["skins", "taunts", "stickers", "cards"];

/** everything of a version ("2xko/latest") */
export function createFighters(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf, isAlike: areAlike },
      parameters: PARAMETERS,
      search: { version, locale: library.locale },
      filters: FILTERS,
      // the names of the fighters are on every list
      filesOf: (kind) => ["fighters", ...filesOf(kind)],
      filesOfPage: (kind) => (kind === "fighters" ? FOR_FIGHTER : []),
      entriesOf: (kind) => entriesOf(library, kind),
      groupsOf: (entries, place) => groupsOf(library, place.kind, foundIn(entries, place)),
    },
    ended,
  );

  /** the part of the page (state/address.ts) whose video the visitor has started: only one plays */
  const playing = signal("");

  /** starts the video of a move or of the list; "" ends the one that plays */
  function play(picked: string) {
    batch(() => {
      playing.value = picked;
      list.pickPart(picked);
    });
  }
  // another page starts quietly
  effect(() => {
    if (list.picks.value) {
      playing.value = "";
    }
  });

  return {
    ...library,
    ...list,
    ...createVersionChoice(version, hasFighters, list.writeAddress, ended),
    ...createFrames(version, ended),
    playing,
    play,
  };
}
