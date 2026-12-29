// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { batch, computed, effect, signal } from "@preact/signals";
import { pageUrl } from "../../../lib/page-url";
import { hasCards } from "../../../lib/runeterra";
import { versionShown, versionsOf } from "../../../lib/versions";
import { newPage, scrollBack, slideTo, toTop, toWhereItWas } from "../../../lib/view-pages";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  type FilterName,
  type Filters,
  KINDS,
  type Kind,
  PARAMETERS,
  type Picks,
  placeInAddress,
} from "./address";
import type { FileKind, Thing } from "./files";
import { createLibrary, lookupKey } from "./library";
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

/** how long after the last letter the address has it: browsers refuse one for every letter */
const ADDRESS_AFTER_MS = 300;

/** an entry of the browser's history, besides what lib/view-pages keeps in it */
interface EntryState {
  cardsDepth?: number;
}

const entryNow = (): EntryState => window.history.state ?? {};
const depthNow = () => entryNow().cardsDepth ?? 0;

/** everything of a version ("lor/latest") */
export function createCards(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const place = placeInAddress();
  const picks = signal<Picks>({ kind: place.kind, key: place.key });
  const filters = signal<Filters>(place.filters);
  const text = signal(place.text);
  /** the node of the picked star, 0 for none */
  const star = signal(place.star);
  /** the word whose meaning is open, and where it stands */
  const asked = signal<Asked | undefined>(undefined);
  const isFailed = signal(false);
  let depth = depthNow();

  /** the kinds the version has: older ones have only cards */
  const kinds = KINDS.filter(library.has);
  if (!kinds.includes(place.kind) && place.key === "") {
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

  const versions = signal<string[]>([]);
  const versionInUse = computed(() => versionShown(versions.value, version.split("/")[1]));
  versionsOf("lor", ended).then(
    (all) => {
      versions.value = all.filter((name) => hasCards(`lor/${name}`));
    },
    () => undefined,
  );

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    const url = addressOf({
      ...picks.peek(),
      filters: filters.peek(),
      text: text.peek(),
      star: star.peek(),
    });
    window.history.replaceState(window.history.state, "", url);
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(picked: Picks) {
    const before = picks.peek();
    if (picked.kind === before.kind && lookupKey(picked.key) === lookupKey(before.key)) {
      return;
    }
    newPage();
    depth += 1;
    const entry: EntryState = { ...entryNow(), cardsDepth: depth };
    window.history.replaceState(entry, "");
    const change = () =>
      batch(() => {
        picks.value = picked;
        star.value = 0;
        if (picked.kind !== before.kind) {
          filters.value = {};
          text.value = "";
        }
        writeAddress();
      });
    slideTo(directionTo(before, picked), change, toTop);
  }

  /** the lists lie beside each other as their names do; a thing lies behind its list */
  function directionTo(before: Picks, after: Picks) {
    const isBack =
      after.key === "" &&
      (after.kind === before.kind || KINDS.indexOf(after.kind) < KINDS.indexOf(before.kind));
    return isBack ? "back" : "forward";
  }

  /** another choice of a filter; none shows everything */
  function pickFilter(name: FilterName, ids: string[]) {
    const { [name]: _before, ...others } = filters.peek();
    filters.value = ids.length > 0 ? { ...others, [name]: ids } : others;
    writeAddress();
  }

  let writing = 0;
  function type(typed: string) {
    text.value = typed;
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
  }

  function clearFilters() {
    batch(() => {
      filters.value = {};
      text.value = "";
    });
    writeAddress();
  }

  function pickStar(node: number) {
    star.value = node;
    writeAddress();
  }

  /** the same page in another version */
  function toVersion(picked: string) {
    const newest = versionShown(versions.peek(), "latest");
    writeAddress();
    const folder = `/lor/${picked === newest ? "latest" : picked}/`;
    window.location.assign(pageUrl(folder) + window.location.search);
  }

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

  const onBack = (event: PopStateEvent) => {
    const before = picks.peek();
    const after = placeInAddress();
    const change = () =>
      batch(() => {
        picks.value = { kind: after.kind, key: after.key };
        filters.value = after.filters;
        text.value = after.text;
        star.value = after.star;
      });
    const direction = depthNow() < depth ? "back" : "forward";
    depth = depthNow();

    if (after.kind === before.kind && after.key === before.key) {
      change();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      change();
      toWhereItWas();
    } else {
      slideTo(direction, change, scrollBack);
    }
  };
  window.addEventListener("popstate", onBack, { signal: ended });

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
    kinds,
    picks,
    filters,
    text,
    star,
    asked,
    thing,
    status,
    listed,
    isListed,
    found,
    groups,
    versions,
    versionInUse,
    pick,
    pickFilter,
    type,
    clearFilters,
    pickStar,
    toVersion,
    again: load,
  };
}
