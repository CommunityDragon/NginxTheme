// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { computed, effect, signal } from "@preact/signals";
import { lookupKey, type Wanted } from "../../../lib/file-library";
import { createFileLoading } from "../../../lib/file-loading";
import { filtersAmong } from "../../../lib/filtered";
import { createListPages, type ListAddress } from "../../../lib/list-pages";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { hasCards } from "../../../lib/runeterra";
import { createSearchWords } from "../../../lib/search-words";
import { createVersionChoice } from "../../../lib/version-choice";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  areAlike,
  COLLECTIBLES,
  FILTERS,
  type Filters,
  isCollectible,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
  TABS,
} from "./address";
import type { FileKind, Listed, Lists, Thing } from "./files";
import { createLibrary } from "./library";
import { entriesOf, foundIn, groupsOf, kindsIn } from "./lists";

/** `none`: the version has no such card, champion … */
export type Status = "waiting" | "done" | "none" | "failed";

export type CardsState = ReturnType<typeof createCards>;

/** a keyword or a term that the visitor pressed in a text */
export interface Asked {
  id: string;
  button: HTMLElement;
}

/** what the list of a kind is drawn with */
const FOR_LIST: Record<Kind, FileKind[]> = {
  cards: ["cards", "keywords", "regions", "sets", "words"],
  champions: ["champions", "regions", "words"],
  relics: ["relics", "words"],
  powers: ["powers", "words"],
  items: ["items", "words"],
  adventures: ["adventures", "regions", "words"],
  collection: [...COLLECTIBLES, "regions", "words"],
  guardians: ["guardians", "words"],
  boards: ["boards", "words"],
  cardbacks: ["cardbacks", "words"],
  emotes: ["emotes", "words"],
  icons: ["icons", "regions", "words"],
};

/** what a page of a kind shows besides */
const FOR_PAGE: Partial<Record<Kind, FileKind[]>> = {
  champions: ["cards", "keywords", "powers", "items", "relics"],
  relics: ["cards", "keywords", "regions", "champions"],
  powers: ["cards", "keywords", "regions", "champions", "adventures", "encounters"],
  items: ["cards", "keywords", "regions", "champions"],
  adventures: ["cards", "keywords", "champions", "powers", "encounters"],
};

/** what only a thing itself says: a champion's card leads to its page, and a collection has other things */
function filesFor(thing: Thing): readonly FileKind[] {
  if ("isChampion" in thing && thing.isChampion) {
    return ["champions"];
  }
  return "collection" in thing && thing.collection ? COLLECTIBLES : [];
}

/** the lists and filters in the address; a picked star of a champion is a part of its page */
const ADDRESS: ListAddress<Kind, Filters> = {
  kinds: KINDS,
  read: () => {
    const { star, ...place } = placeInAddress();
    return { ...place, part: star ? String(star) : "" };
  },
  write: ({ part, ...place }) => addressOf({ ...place, star: Number(part) }),
  isAlike: areAlike,
};

/** everything of a version ("lor/latest") */
export function createCards(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const pages = createListPages(ADDRESS, ended);
  const { picks, list, filters, text, part } = pages;
  /** the node of the picked star, 0 for none */
  const star = computed(() => Number(part.value));
  /** the word whose meaning is open, and where it stands */
  const asked = signal<Asked | undefined>(undefined);

  const hasList = (kind: Kind) => kindsIn(kind).some(library.has);
  /** the lists the version has: older ones have no adventures */
  const tabs = TABS.filter(hasList);
  if (!hasList(picks.peek().kind) && picks.peek().key === "") {
    pages.correct({ kind: "cards", key: "" });
  }

  /** what the page is about, undefined on a list */
  const thing = computed((): Thing | undefined => {
    const { kind, key } = picks.value;
    return key && kind !== "collection"
      ? (library.byId[kind].value.get(lookupKey(key)) ?? library.whole(kind, key))
      : undefined;
  });

  /** the same, as other lists have it */
  const shown = computed(() =>
    thing.value ? { kind: picks.value.kind as FileKind, thing: thing.value } : undefined,
  );

  /** the list under a page: the cards for one of a kind that the version does not have */
  const listed = computed((): Kind => (hasList(list.value) ? list.value : "cards"));
  /** the filters that the list has */
  const narrowed = computed(() => filtersAmong(FILTERS[listed.value], filters.value));

  /** what the list is drawn with. A picked collection has the id of one of its things, which can be of
   *  another kind than those of the list */
  const forList = computed(() => {
    const [collection] = narrowed.value.collection ?? [];
    const isElsewhere =
      collection !== undefined &&
      isCollectible(listed.value) &&
      !library.byId[listed.value].value.has(lookupKey(collection));
    return [...FOR_LIST[listed.value], ...(isElsewhere ? COLLECTIBLES : [])].filter(library.has);
  });
  const needed = computed((): Wanted<Lists>[] => {
    const { kind, key } = picks.value;
    const rest = key && kind !== "collection" && hasList(kind) ? library.restOf(kind, key) : [];
    const forPage = [
      ...(key ? [...FOR_LIST[kind], ...(FOR_PAGE[kind] ?? [])] : []),
      ...(thing.value ? filesFor(thing.value) : []),
    ];
    return [...forList.value, ...forPage.filter(library.has), ...rest];
  });
  const loading = createFileLoading<Wanted<Lists>>({ ...library, needed, page: picks }, ended);

  const status = computed<Status>(() => {
    const { kind, key } = picks.value;
    const isThere = hasList(kind);
    const isKnown = !isThere || (kind !== "collection" && library.loaded.value.has(kind));
    if (!isThere || (key && isKnown && !thing.value)) {
      return "none";
    }
    if (loading.isReady.value) {
      return "done";
    }
    return loading.isFailed.value ? "failed" : "waiting";
  });

  const areThere = (kinds: FileKind[]) => kinds.every((kind) => library.loaded.value.has(kind));
  /** the list is there */
  const isListed = computed(() => areThere(forList.value));
  const isListFailed = computed(() => !isListed.value && loading.isFailed.value);
  /** the page can stand with what the list of its kind knows of its thing, while the rest is on its way */
  const isOutlined = computed(
    () =>
      status.value === "waiting" &&
      thing.value !== undefined &&
      areThere(FOR_LIST[picks.value.kind].filter(library.has)),
  );
  const words = createSearchWords({ version, locale: library.locale, text }, ended);
  const entries = computed(() =>
    isListed.value
      ? kindsIn(listed.value).map((kind) => ({
          kind,
          all: entriesOf(library, kind).map((entry) => ({
            ...entry,
            search: words(PARAMETERS[kind], entry.thing.id),
          })),
        }))
      : [],
  );
  const groups = computed(() => {
    const isOverview = listed.value === "collection";
    return entries.value.flatMap(({ kind, all }) => {
      const shown = { kind, filters: narrowed.value, text: text.value };
      const things = foundIn(library, all, shown);
      const whole = things.length > 0 ? [{ id: kind, kind, things }] : [];
      return isOverview ? whole : groupsOf(kind, things);
    });
  });
  /** all of the groups, one after the other */
  const found = computed(() =>
    groups.value.flatMap(({ kind, things }) => things.map((thing) => ({ kind, thing }) as Listed)),
  );

  const names = computed(() =>
    entries.value.flatMap(({ all }) => all.map(({ thing: { name } }) => spelled(name))),
  );
  /** a name of the list that is nearly what was typed, when nothing is found; "" for none */
  const nearest = computed(() =>
    isListed.value && found.value.length === 0 ? nearestName(text.value, names.value) : "",
  );

  /** something is picked or typed that the list is narrowed down by */
  const isFiltered = computed(() => text.value !== "" || Object.keys(narrowed.value).length > 0);

  const versionChoice = createVersionChoice(version, hasCards, pages.writeAddress, ended);

  // the tab's title says what this is about
  effect(() => {
    const { kind: shown, key } = picks.value;
    if (key === "") {
      showSubject(undefined);
    } else if (thing.value && shown !== "collection") {
      const { id, name } = thing.value;
      showSubject({ name: name || id, params: { [PARAMETERS[shown]]: id } });
    }
  });

  return {
    ...library,
    ...pages,
    ...versionChoice,
    tabs,
    narrowed,
    star,
    asked,
    thing,
    shown,
    status,
    listed,
    isListed,
    isListFailed,
    isOutlined,
    found,
    isFiltered,
    nearest,
    groups,
    pickStar: (node: number) => pages.pickPart(node ? String(node) : ""),
    again: loading.load,
  };
}
