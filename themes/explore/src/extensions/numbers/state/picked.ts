// What is picked, as signals: the thing that shows and the list under it, the build a champion is worked out with,
// and what the files have about them. The pages come and go as those of lib/list-pages do.

import { batch, computed, effect, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library";
import { FORMS, type Form, type TablePicks } from "../../../lib/number-pages";
import { pageAddress } from "../../../lib/page-address";
import {
  createSearchFilter,
  createSearchWords,
  queryInAddress,
  withQuery,
} from "../../../lib/search-words";
import { createSheetSwitch } from "../../../lib/sheet-switch";
import { versionBefore, versionShown } from "../../../lib/versions";
import {
  directionOf,
  leaveSheet,
  newPage,
  pageDepth,
  scrollBack,
  slideTo,
  toTop,
  toWhereItWas,
} from "../../../lib/view-pages";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  type Build,
  buildInAddress,
  type Chips,
  chipsInAddress,
  hasTable,
  KINDS,
  type Kind,
  NO_BUILD,
  NO_CHIPS,
  PARAMETERS,
  type Page,
  type Picks,
  picksFrom,
  picksInAddress,
  SLOTS,
} from "./address";
import { createBeside } from "./beside";
import {
  type Augment,
  type Champion,
  type Item,
  type ListedAugment,
  type ListedItem,
  loadChampion,
  locale,
  type Rune,
  withParts,
} from "./files";
import { createHistory } from "./history";
import { createLibrary } from "./library";
import { createLoading } from "./loading";
import { modesForChampion, modesOf, modesWith, USUAL_MODE } from "./modes";
import { createOlder } from "./older";
import { createStory } from "./story";
import { createUnits } from "./units";

export type PickedState = ReturnType<typeof createPicked>;

/** the numbers or the history of a thing: what is over them in its sheet stands still while they slide */
const PART_OF_PAGE = ".view-page .view-page";

/** the same list in the same form, or the same thing */
const isSamePage = (one: Picks, other: Picks) =>
  one.kind === other.kind &&
  one.key === other.key &&
  (one.key !== "" || one.table.form === other.table.form);

/** a champion has a file of its own, and the units have a page of their own */
const hasLists = (kind: Kind) => kind !== "champions" && kind !== "units";

/** champions, items, runes and augments of a patch ("lol/latest") */
export function createPicked(patch: string, ended: AbortSignal) {
  const library = createLibrary(patch, ended);
  const { champions, items, augments, byId, whole, restOf, want } = library;
  const picks = signal<Picks>(picksInAddress());
  const build = signal<Build>(buildInAddress());
  /** the list that shows, also under a thing of another one, and the level that its table is for */
  const list = signal<Picks>(picksFrom(picks.peek(), { key: "" }));
  const listLevel = signal(build.peek().level);
  const champion = signal<Champion | undefined>(undefined);
  const text = createSearchFilter(ended);
  /** units have their other names in the file the page shows */
  const searched = computed(() => (list.value.kind === "units" ? "" : text.value));
  const searchWords = createSearchWords({ version: patch, locale, text: searched }, ended);
  /** what the list is narrowed down to */
  const chips = signal<Chips>(chipsInAddress());
  const units = createUnits(patch, chips, ended);
  /** ranks picked by hand, by the ability's key */
  const ranks = signal<Record<string, number>>({});
  /** what no build says, by the formulas' name for it: "target's health", "Q stacks" */
  const given = signal<Record<string, number>>({});
  let depth = pageDepth();

  effect(() => {
    if (picks.value.key === "") {
      batch(() => {
        list.value = picks.value;
        listLevel.value = build.value.level;
      });
    }
  });

  /** what the list says of the picked item, rune or augment */
  const outline = computed((): ListedItem | Rune | ListedAugment | undefined => {
    const { kind, key } = picks.value;
    return hasLists(kind) ? byId[kind].value.get(lookupKey(key)) : undefined;
  });
  /** all of it. When it comes before the list it waits: the items it is made of would push the rest of the page down */
  const thing = computed((): Item | Rune | Augment | undefined => {
    const { kind, key } = picks.value;
    return hasLists(kind) && outline.value ? whole(kind, key) : undefined;
  });
  /** the build's items, as far as they are known */
  const worn = computed(() => build.value.items.flatMap((id) => whole("items", String(id)) ?? []));

  /** what the files call the ids in them */
  const words = computed(() => [...library.words.value, ...(champion.value?.words ?? [])]);

  /** the modes that have any of the items or augments */
  const listModes = computed(() => {
    const { kind } = list.value;
    const lists = {
      items: items.value,
      augments: augments.value,
      runes: [],
      champions: [],
      units: [],
    };
    return modesWith(lists[kind], words.value);
  });
  /** the game modes to choose from, the usual one first; none when they are all the same */
  const modes = computed(() => {
    const { kind, key } = picks.value;
    if (key === "") {
      return listModes.value;
    }
    if (kind === "champions") {
      // those every champion has are there from the start, so that the page does not move
      return ofThing.status.value === "none"
        ? []
        : modesForChampion(champion.value?.abilities ?? [], words.value);
    }
    return thing.value ? modesOf([thing.value], words.value) : [];
  });
  /** the picked mode when it is one of them, or else the first */
  const oneOf = (offered: string[], picked: string) =>
    offered.includes(picked) ? picked : (offered[0] ?? USUAL_MODE);
  const mode = computed(() => oneOf(modes.value, picks.value.mode));
  /** the mode whose things are listed */
  const listMode = computed(() => oneOf(listModes.value, list.value.mode));

  const older = createOlder(patch, picks, mode, ended);
  /** the champion or thing itself, once it is there */
  const whatShows = computed(() =>
    picks.value.kind === "champions"
      ? champion.value
      : thing.value && withParts(items.value, thing.value),
  );
  const history = createHistory(patch, picks, whatShows, ended);
  const story = createStory(history, older, picks);
  /** a patch that has it, for the page of one that does not; "" when none is known */
  const foundIn = computed(() => {
    const newest = history.loaded.value?.versions[0];
    if (!newest) {
      return "";
    }
    const all = older.versions.value;
    return newest.data ? versionShown(all, "latest") : versionBefore(all, newest.patch);
  });

  /** what of the build goes into the address: a champion has all of it, the table of all of them the level */
  function buildFor({ kind, key, table }: Picks) {
    if (kind !== "champions" || (key === "" && table.form === "")) {
      return NO_BUILD;
    }
    return key === "" ? { ...NO_BUILD, level: build.value.level } : build.value;
  }

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    const now = picks.peek();
    // a thing of another list than the one under it has nothing to do with its filters
    const isOfList = now.key === "" || now.kind === list.peek().kind;
    const url = addressOf({ ...now, ...chips.peek() }, buildFor(now));
    pageAddress.write(withQuery(url, isOfList ? text.peek() : ""));
  }

  /** the lists lie beside each other as their names do, and the forms of one list as in the choice between them */
  function directionTo(before: Picks, after: Picks, isBack: boolean) {
    const placeOf = ({ kind, table }: Picks) =>
      KINDS.indexOf(kind) * FORMS.length + FORMS.indexOf(table.form);
    const isBefore = placeOf(after) < placeOf(before);
    return directionOf(before, after, isBack || (after.key === "" && isBefore));
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(change: Partial<Picks>, { isBack = false } = {}) {
    const before = picks.peek();
    const after = picksFrom(before, change);
    if (isSamePage(before, after) && before.page === after.page) {
      return;
    }
    newPage();
    depth = pageDepth();
    const show = () =>
      batch(() => {
        if (after.key === "" && after.kind !== list.peek().kind) {
          text.value = "";
          chips.value = NO_CHIPS;
        }
        picks.value = after;
        ranks.value = {};
        given.value = {};
        writeAddress();
      });
    slideTo(directionTo(before, after, isBack), show, toTop);
  }

  /** from a thing to the list under it */
  const close = () => leaveSheet(() => pick(list.peek()));

  /** the way to a page that a click shows here and another tab from its address */
  function linkTo(change: Partial<Picks>, from = picks.value) {
    const to = picksFrom(from, change);
    return { href: addressOf(to, buildFor(to)), onPick: () => pick(change) };
  }

  /** the list as tiles, as a table or with a few side by side, each an entry of its own */
  const pickForm = (form: Form) => pick({ table: { ...picks.peek().table, form } });

  /** another order, or others to compare */
  function pickInTable(change: Partial<TablePicks>) {
    picks.value = { ...picks.value, table: { ...picks.value.table, ...change } };
    writeAddress();
  }

  function pickChip(change: Partial<Chips>) {
    chips.value = { ...chips.value, ...change };
    writeAddress();
  }

  function clearFilters() {
    batch(() => {
      text.value = "";
      chips.value = NO_CHIPS;
      pickMode("");
    });
    writeAddress();
  }

  const isFiltered = computed(
    () =>
      text.value !== "" ||
      list.value.mode !== "" ||
      Object.values(chips.value).some((one) => one !== ""),
  );

  /** the same page for another mode */
  function pickMode(picked: string) {
    picks.value = { ...picks.value, mode: picked === modes.value[0] ? "" : picked };
    writeAddress();
  }

  /** the numbers lie before the history */
  const directionOfPage = (page: Page) => (page === "" ? "back" : "forward");

  /** the other page of the same champion or thing, in the place of this one */
  function pickPage(page: Page) {
    newPage();
    depth = pageDepth();
    const show = () => {
      picks.value = { ...picksFrom(picks.value, { key: picks.value.key }), page };
      writeAddress();
    };
    slideTo(directionOfPage(page), show, toTop, PART_OF_PAGE);
  }

  /** what its history is narrowed down to, or the number and the rank its line is of */
  function pickOfHistory(change: Partial<Pick<Picks, "part" | "number" | "rank">>) {
    picks.value = { ...picks.value, ...change };
    writeAddress();
  }

  /** compares with another patch, "" for none */
  function pickSince(since: string) {
    picks.value = { ...picks.value, since };
    writeAddress();
  }

  function setBuild(change: Partial<Build>) {
    batch(() => {
      if (change.level !== undefined && change.level !== build.value.level) {
        ranks.value = {};
      }
      build.value = { ...build.value, ...change };
    });
    writeAddress();
  }

  /** puts an item on, or takes it off again */
  function toggleItem(id: number) {
    const on = build.value.items;
    if (on.includes(id)) {
      setBuild({ items: on.filter((one) => one !== id) });
    } else if (on.length < SLOTS) {
      setBuild({ items: [...on, id] });
    }
  }

  // both are there before the view listens for Back: they write into the address what it then reads
  /** the filters have a sheet of their own (components/ListFilters) */
  const filterSheet = createSheetSwitch("filters", ended, writeAddress);
  const itemPicker = createSheetSwitch("items", ended, writeAddress);
  /** the items to pick from, over the champion */
  function openPicker() {
    itemPicker.open();
    want("items").catch(() => undefined);
  }

  async function findThing(stopped: AbortSignal) {
    const { kind, key } = picks.peek();
    if (kind === "units") {
      return (await units.load()) && units.all.value.some(({ id }) => id === key);
    }
    if (kind !== "champions") {
      // the list too: it has what an item is made of, and the names of the modes
      await Promise.all([kind, ...restOf(kind, key)].map(want));
      return thing.value !== undefined;
    }
    want(kind).catch(() => undefined); // the champion shows without the names of the others
    if (champion.value?.alias.toLowerCase() !== key) {
      champion.value = undefined;
      champion.value = await loadChampion(patch, key, stopped);
    }
    return true;
  }

  async function findList() {
    const { kind } = list.peek();
    if (kind === "units") {
      return units.load();
    }
    await want(kind);
    return true;
  }

  const ofThing = createLoading(
    computed(() => (picks.value.key === "" ? "" : `${picks.value.kind}/${picks.value.key}`)),
    findThing,
    ended,
  );
  const ofList = createLoading(
    computed(() => list.value.kind),
    findList,
    ended,
  );

  /** those that are picked to stand side by side, as far as the patch has them */
  const besideEachOther = computed(() => {
    const { kind, table } = list.value;
    const all =
      kind === "items"
        ? items.value.map(({ id, name }) => ({ key: String(id), name }))
        : champions.value.champions;
    return table.compare.flatMap((one) => all.find(({ key }) => key === one) ?? []);
  });

  /** the table of all has a title of its own, and so has a comparison */
  function subjectOfList({ kind, table }: Picks) {
    if (table.form === "" || !hasTable(kind)) {
      return undefined;
    }
    const isOfItems = kind === "items";
    const compared = table.form === "side" ? besideEachOther.value : [];
    return {
      name: compared.map(({ name }) => name).join(" · "),
      params: {
        ...(isOfItems && { show: kind }),
        as: table.form,
        ...(compared.length > 0 && { compare: compared.map(({ key }) => key).join(",") }),
      },
      page: isOfItems ? "items" : "table",
    };
  }

  /** the build stays when the address of a page says nothing about it */
  function buildAfter(after: Picks) {
    const said = buildInAddress();
    if (after.kind === "champions" && after.key !== "") {
      return said;
    }
    return after.table.form === "" ? build.peek() : { ...build.peek(), level: said.level };
  }

  const onBack = (event: PopStateEvent) => {
    const before = picks.peek();
    const after = picksInAddress();
    const show = () =>
      batch(() => {
        picks.value = after;
        build.value = buildAfter(after);
        // another champion's are its own
        if (after.key !== before.key) {
          ranks.value = {};
          given.value = {};
        }
        // the page of one says nothing about the list under it
        if (after.key === "") {
          text.value = queryInAddress();
          chips.value = chipsInAddress();
        }
      });
    const isBack = pageDepth() < depth;
    const isSameEntry = pageDepth() === depth;
    depth = pageDepth();

    if (isSameEntry && isSamePage(before, after)) {
      show();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      show();
      toWhereItWas();
    } else if (isSamePage(before, after) && after.page !== before.page) {
      slideTo(directionOfPage(after.page), show, scrollBack, PART_OF_PAGE);
    } else {
      slideTo(directionOf(before, after, isBack), show, scrollBack);
    }
  };
  window.addEventListener("popstate", onBack, { signal: ended });

  // a champion is worked out with everything about the build's items
  effect(() => {
    const { items: ids } = build.value;
    const rest = ids.flatMap((id) => restOf("items", String(id)));
    // its pictures are in the list
    const list = ids.length > 0 ? (["items"] as const) : [];
    Promise.all([...list, ...rest].map(want)).catch(() => undefined);
  });
  // the tab's title says whose numbers these are
  effect(() => {
    const { kind, key, page } = picks.value;
    if (kind === "units") {
      const unit = units.all.value.find((row) => row.id === key);
      showSubject(unit ? { name: unit.name, params: { unit: key } } : undefined);
      return;
    }
    const listed = champions.value.champions.find((one) => one.key === key);
    const name = (kind === "champions" ? listed : outline.value)?.name ?? history.name.value;
    const params = { [PARAMETERS[kind]]: key };
    if (key === "") {
      showSubject(subjectOfList(picks.value));
    } else if (name && page !== "") {
      showSubject({ name, params: { ...params, show: page }, page });
    } else if (name) {
      showSubject({ name, params });
    }
  });
  return {
    ...library,
    units,
    words,
    ...older,
    ...createBeside(patch, ended),
    history,
    story,
    foundIn,
    patch,
    picks,
    list,
    listLevel,
    build,
    champion,
    thing,
    outline,
    worn,
    status: ofThing.status,
    again: ofThing.load,
    listStatus: ofList.status,
    listAgain: ofList.load,
    text,
    type(typed: string) {
      text.value = typed;
    },
    searchWords,
    chips,
    isFiltered,
    clearFilters,
    filterSheet,
    ranks,
    given,
    modes,
    mode,
    listModes,
    listMode,
    pick,
    close,
    pickPage,
    pickOfHistory,
    besideEachOther,
    linkTo,
    pickForm,
    pickInTable,
    pickChip,
    pickMode,
    pickSince,
    setBuild,
    toggleItem,
    itemPicker,
    openPicker,
  };
}
