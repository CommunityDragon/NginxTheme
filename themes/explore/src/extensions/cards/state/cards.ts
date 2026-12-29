// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { computed, effect, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library";
import { createListPages, type ListAddress } from "../../../lib/list-pages";
import { hasCards } from "../../../lib/runeterra";
import { createVersionChoice } from "../../../lib/version-choice";
import { showSubject } from "../../../lib/view-subject";
import { addressOf, type Filters, KINDS, type Kind, PARAMETERS, placeInAddress } from "./address";
import type { FileKind, Thing } from "./files";
import { createLibrary } from "./library";
import { entriesOf, foundIn, groupsOf } from "./lists";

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
};

/** what a page of a kind shows besides */
const FOR_PAGE: Record<Kind, FileKind[]> = {
  cards: [],
  champions: ["cards", "keywords", "powers", "items", "relics"],
  relics: ["cards", "keywords", "regions", "champions"],
  powers: ["cards", "keywords", "regions", "champions", "adventures", "encounters"],
  items: ["cards", "keywords", "regions", "champions"],
  adventures: ["cards", "keywords", "champions", "powers", "encounters"],
};

/** the lists and filters in the address; a picked star of a champion is a part of its page */
const ADDRESS: ListAddress<Kind, Filters> = {
  kinds: KINDS,
  read: () => {
    const { star, ...place } = placeInAddress();
    return { ...place, part: star ? String(star) : "" };
  },
  write: ({ part, ...place }) => addressOf({ ...place, star: Number(part) }),
};

/** everything of a version ("lor/latest") */
export function createCards(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const pages = createListPages(ADDRESS, ended);
  const { picks, filters, text, part } = pages;
  /** the node of the picked star, 0 for none */
  const star = computed(() => Number(part.value));
  /** the word whose meaning is open, and where it stands */
  const asked = signal<Asked | undefined>(undefined);
  const isFailed = signal(false);

  /** the kinds the version has: older ones have only cards */
  const kinds = KINDS.filter(library.has);
  if (!kinds.includes(picks.peek().kind) && picks.peek().key === "") {
    picks.value = { kind: "cards", key: "" };
  }

  /** what the page is about, undefined on a list */
  const thing = computed((): Thing | undefined => {
    const { kind, key } = picks.value;
    return key ? library.byId[kind].value.get(lookupKey(key)) : undefined;
  });

  /** the list beside a page: the cards for one of a kind that the version does not have */
  const listed = computed((): Kind => (library.has(picks.value.kind) ? picks.value.kind : "cards"));

  /** a page waits for all it shows, so that nothing moves later */
  const needed = computed(() => {
    const { kind, key } = picks.value;
    const isChampionCard = thing.value && "isChampion" in thing.value && thing.value.isChampion;
    const files = [
      ...FOR_LIST[listed.value],
      ...(key ? FOR_PAGE[kind] : []),
      ...(isChampionCard ? (["champions"] as const) : []),
    ];
    return files.filter(library.has);
  });
  const missing = computed(() => needed.value.filter((kind) => !library.loaded.value.has(kind)));

  const status = computed<Status>(() => {
    const { kind, key } = picks.value;
    const isKnown = !library.has(kind) || library.loaded.value.has(kind);
    if (key && isKnown && !thing.value) {
      return "none";
    }
    if (missing.value.length === 0) {
      return "done";
    }
    return isFailed.value ? "failed" : "waiting";
  });

  /** the list is there */
  const isListed = computed(() =>
    FOR_LIST[listed.value].every((kind) => library.loaded.value.has(kind)),
  );
  const entries = computed(() => (isListed.value ? entriesOf(library, listed.value) : []));
  const groups = computed(() => {
    const shown = { kind: listed.value, filters: filters.value, text: text.value };
    return groupsOf(listed.value, foundIn(library, entries.value, shown));
  });
  /** all of the groups, one after the other */
  const found = computed(() => groups.value.flatMap(({ things }) => things));

  const versionChoice = createVersionChoice(version, hasCards, pages.writeAddress, ended);

  /** loads what the page needs; a card says only then whether it is a champion's */
  async function load() {
    const { kind: wanted, key } = picks.peek();
    isFailed.value = false;
    try {
      while (missing.peek().length > 0) {
        await Promise.all(missing.peek().map(library.want));
      }
    } catch {
      const isSame = picks.peek().kind === wanted && picks.peek().key === key;
      isFailed.value = !ended.aborted && isSame;
    }
  }

  // the tab's title says what this is about
  effect(() => {
    const { kind: shown, key } = picks.value;
    if (key === "") {
      showSubject(undefined);
    } else if (thing.value) {
      const { id, name } = thing.value;
      showSubject({ name: name || id, params: { [PARAMETERS[shown]]: id } });
    }
  });
  effect(() => {
    if (missing.value.length > 0) {
      load();
    }
  });

  return {
    ...library,
    ...pages,
    ...versionChoice,
    kinds,
    star,
    asked,
    thing,
    status,
    listed,
    isListed,
    found,
    groups,
    pickStar: (node: number) => pages.pickPart(node ? String(node) : ""),
    again: load,
  };
}
