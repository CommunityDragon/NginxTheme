// The page's state as signals: which list or thing shows, the filters, what the files have about it, and
// which video plays.
import { batch, computed, effect, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library";
import { createFileLoading } from "../../../lib/file-loading";
import { createListPages, type ListAddress } from "../../../lib/list-pages";
import { hasFighters } from "../../../lib/two-xko";
import { createVersionChoice } from "../../../lib/version-choice";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  type Filters,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
  type ThingKind,
} from "./address";
import type { Listed } from "./files";
import { createLibrary } from "./library";
import { areAlike, entriesOf, filesOf, filtersFor, foundIn, groupsOf } from "./lists";

/** `none`: the version has no such fighter, skin … */
export type Status = "waiting" | "done" | "none" | "failed";

export type FightersState = ReturnType<typeof createFighters>;

/** what a fighter's page shows besides */
const FOR_FIGHTER: ThingKind[] = ["skins", "taunts", "stickers", "cards"];

const ADDRESS: ListAddress<Kind, Filters> = {
  kinds: KINDS,
  read: placeInAddress,
  write: addressOf,
  isAlike: areAlike,
};

/** everything of a version ("2xko/latest") */
export function createFighters(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const pages = createListPages(ADDRESS, ended);
  const { picks, filters, text } = pages;
  /** the part of the page (state/address.ts) whose video the visitor has started: only one plays */
  const playing = signal("");

  /** what the page is about, undefined on a list */
  const shown = computed((): Listed | undefined => {
    const { kind, key } = picks.value;
    const thing =
      kind === "collectibles" || key === ""
        ? undefined
        : library.byId[kind].value.get(lookupKey(key));
    return thing && ({ kind, thing } as Listed);
  });

  /** the names of the fighters are on every list */
  const forList = computed((): ThingKind[] => ["fighters", ...filesOf(picks.value.kind)]);
  /** a page waits for all it shows, so that nothing moves later */
  const needed = computed(() => {
    const { kind, key } = picks.value;
    return kind === "fighters" && key ? [...forList.value, ...FOR_FIGHTER] : forList.value;
  });
  const loading = createFileLoading<ThingKind>({ ...library, needed, page: picks }, ended);

  const status = computed<Status>(() => {
    const { kind, key } = picks.value;
    const isKnown = kind !== "collectibles" && library.loaded.value.has(kind);
    if (key && isKnown && !shown.value) {
      return "none";
    }
    if (loading.isReady.value) {
      return "done";
    }
    return loading.isFailed.value ? "failed" : "waiting";
  });

  /** the list is there */
  const isListed = computed(() => forList.value.every((file) => library.loaded.value.has(file)));
  const entries = computed(() => (isListed.value ? entriesOf(library, picks.value.kind) : []));
  const groups = computed(() => {
    const { kind } = picks.value;
    const place = { kind, filters: filters.value, text: text.value };
    return groupsOf(kind, foundIn(entries.value, place));
  });
  /** all of the groups, one after the other */
  const found = computed(() => groups.value.flatMap(({ things }) => things));
  /** something is picked or typed that the list is narrowed down by */
  const isFiltered = computed(
    () => text.value !== "" || Object.keys(filtersFor(picks.value.kind, filters.value)).length > 0,
  );

  /** starts the video of a move or of the list; "" ends the one that plays */
  function play(picked: string) {
    batch(() => {
      playing.value = picked;
      pages.pickPart(picked);
    });
  }

  // the tab's title says what this is about
  effect(() => {
    if (picks.value.key === "") {
      showSubject(undefined);
    } else if (shown.value) {
      const { kind, thing } = shown.value;
      showSubject({ name: thing.name, params: { [PARAMETERS[kind]]: thing.id } });
    }
  });
  // another page starts quietly
  effect(() => {
    if (picks.value) {
      playing.value = "";
    }
  });

  return {
    ...library,
    ...pages,
    ...createVersionChoice(version, hasFighters, pages.writeAddress, ended),
    playing,
    shown,
    status,
    isListed,
    entries,
    found,
    groups,
    isFiltered,
    play,
    again: loading.load,
  };
}
