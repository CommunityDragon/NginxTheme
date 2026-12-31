// The page's state as signals: what is picked, the build a champion is worked out with, and what the
// files have about both.
import { batch, computed, effect, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library";
import type { Form, TablePicks } from "../../../lib/number-pages";
import {
  createSearchFilter,
  createSearchWords,
  queryInAddress,
  withQuery,
} from "../../../lib/search-words";
import { versionBefore, versionShown } from "../../../lib/versions";
import { newPage, scrollBack, slideTo, toTop, toWhereItWas } from "../../../lib/view-pages";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  type Build,
  buildInAddress,
  type Chips,
  chipsInAddress,
  hasTable,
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
  isMissing,
  type ListedAugment,
  type ListedItem,
  loadChampion,
  locale,
  type Rune,
  withParts,
} from "./files";
import { createHistory } from "./history";
import { createLibrary } from "./library";
import { modesForChampion, modesOf, modesWith, USUAL_MODE } from "./modes";
import { createOlder } from "./older";
import { createStory } from "./story";
import { createUnits, startUnitDrawer } from "./units";

/** `none`: there is no such champion, item, rune or augment */
export type Status = "waiting" | "done" | "none" | "failed";

export type NumbersState = ReturnType<typeof createNumbers>;

/** a champion has a file of its own, and the units have a page of their own */
const hasLists = (kind: Kind) => kind !== "champions" && kind !== "units";

/** champions, items, runes and augments of a patch ("lol/latest") */
export function createNumbers(patch: string, ended: AbortSignal) {
  const library = createLibrary(patch, ended);
  const { champions, items, augments, byId, whole, restOf, want } = library;
  const picks = signal<Picks>(picksInAddress());
  const units = createUnits(patch, ended);
  startUnitDrawer(picks.value);
  const build = signal<Build>(buildInAddress());
  const champion = signal<Champion | undefined>(undefined);
  const status = signal<Status>("waiting");
  const filter = createSearchFilter(ended);
  // Units already have their words in the file the page shows.
  const text = computed(() => (picks.value.kind === "units" ? "" : filter.value));
  const searchWords = createSearchWords({ version: patch, locale, text }, ended);
  /** what the overview is narrowed down to */
  const chips = signal<Chips>(chipsInAddress());
  /** ranks picked by hand, by the ability's key */
  const ranks = signal<Record<string, number>>({});
  /** what no build says, by the formulas' name for it: "target's health", "Q stacks" */
  const given = signal<Record<string, number>>({});
  const isPicking = signal(false);
  let running: AbortController | undefined;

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
    const { kind } = picks.value;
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
      return status.value === "none"
        ? []
        : modesForChampion(champion.value?.abilities ?? [], words.value);
    }
    return thing.value ? modesOf([thing.value], words.value) : [];
  });
  /** the picked mode when it is one of them, or else the first */
  const oneOf = (offered: string[]) =>
    offered.includes(picks.value.mode) ? picks.value.mode : (offered[0] ?? USUAL_MODE);
  const mode = computed(() => oneOf(modes.value));
  /** the mode whose things are listed, which an item without numbers of its own for it keeps */
  const listMode = computed(() => oneOf(listModes.value));

  const older = createOlder(patch, picks, mode, ended);
  /** the champion or thing itself, once it is there */
  const shown = computed(() =>
    picks.value.kind === "champions"
      ? champion.value
      : thing.value && withParts(items.value, thing.value),
  );
  const history = createHistory(patch, picks, shown, ended);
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
    const url = addressOf({ ...picks.value, ...chips.value }, buildFor(picks.value));
    window.history.replaceState(window.history.state, "", withQuery(url, filter.peek()));
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(change: Partial<Picks>) {
    const before = picks.value;

    const drawer = change.kind === "units" && change.key;
    newPage();
    if (drawer) {
      window.history.replaceState({ ...window.history.state, unitDrawer: true }, "");
    }
    batch(() => {
      picks.value = picksFrom(before, change);
      ranks.value = {};
      given.value = {};
      if (picks.value.kind !== before.kind) {
        filter.value = "";
        chips.value = NO_CHIPS;
        units.kind.value = "";
        units.map.value = "";
      }
    });
    writeAddress();

    if (!drawer) {
      toTop();
    }
    load();
  }

  /** the way to a page that a click shows here and another tab from its address */
  function linkTo(change: Partial<Picks>) {
    const to = picksFrom(picks.value, change);
    return { href: addressOf(to, buildFor(to)), onPick: () => pick(change) };
  }

  /** the overview as tiles, as a table or with a few side by side, each an entry of its own */
  function pickForm(form: Form) {
    newPage();
    pickInTable({ form });
    toTop();
  }

  /** another order, or others to compare */
  function pickInTable(change: Partial<TablePicks>) {
    picks.value = { ...picks.value, table: { ...picks.value.table, ...change } };
    writeAddress();
  }

  function pickChip(change: Partial<Chips>) {
    chips.value = { ...chips.value, ...change };
    writeAddress();
  }

  /** the same page for another mode */
  function pickMode(picked: string) {
    picks.value = { ...picks.value, mode: picked === modes.value[0] ? "" : picked };
    writeAddress();
  }

  /** the other page of the same champion or thing, in the place of this one */
  function pickPage(page: Page) {
    newPage();
    toTop();
    slideTo(page === "" ? "back" : "forward", () => {
      picks.value = { ...picksFrom(picks.value, { key: picks.value.key }), page };
      writeAddress();
    });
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

  /** the picker has an entry of its own, so that Back closes it on a phone */
  function openPicker() {
    window.history.pushState({ ...window.history.state, isPicking: true }, "");
    isPicking.value = true;
    want("items").catch(() => undefined);
  }

  function closePicker() {
    if (isPicking.value) {
      window.history.back();
    }
  }

  async function loadPicked(stopped: AbortSignal) {
    const { kind, key } = picks.value;
    if (kind === "units") {
      return units.load();
    }
    if (kind !== "champions" && key !== "") {
      // the list too: it has what an item is made of, and the names of the modes
      await Promise.all([kind, ...restOf(kind, key)].map(want));
      return thing.value !== undefined;
    }
    if (key === "") {
      await want(kind);
      return true;
    }
    want(kind).catch(() => undefined); // the champion shows without the list beside it
    if (champion.value?.alias.toLowerCase() !== key) {
      champion.value = undefined;
      champion.value = await loadChampion(patch, key, stopped);
    }
    return true;
  }

  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    status.value = "waiting";
    try {
      const isFound = await loadPicked(stopped);
      if (!stopped.aborted) {
        status.value = isFound ? "done" : "none";
      }
    } catch (error) {
      if (!stopped.aborted) {
        status.value = isMissing(error) ? "none" : "failed";
      }
    }
  }

  /** those that are picked to stand side by side, as far as the patch has them */
  const besideEachOther = computed(() => {
    const { kind, table } = picks.value;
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

  const onBack = () => {
    if (isPicking.value) {
      isPicking.value = false;
      writeAddress(); // the entry behind the picker has the build from before it
      return;
    }
    const before = picks.value;
    const said = picksInAddress();
    // the page of one says nothing about the list of all
    const isOfOne = said.key !== "" && said.kind === before.kind;
    const after = isOfOne ? { ...said, table: before.table } : said;
    const show = () =>
      batch(() => {
        picks.value = after;
        filter.value = queryInAddress();
        chips.value = chipsInAddress();
        build.value = buildInAddress();
      });
    const isSame = after.kind === before.kind && after.key === before.key;
    if (isSame && after.page !== before.page) {
      slideTo(after.page === "" ? "back" : "forward", show, scrollBack);
      return;
    }

    show();
    if (!isSame) {
      load();
    }
    toWhereItWas();
  };
  window.addEventListener("popstate", onBack, { signal: ended });
  ended.addEventListener("abort", () => running?.abort(), { once: true });

  // a champion is worked out with everything about the build's items
  effect(() => {
    const { items: ids } = build.value;
    const rest = ids.flatMap((id) => restOf("items", String(id)));
    Promise.all(rest.map(want)).catch(() => undefined);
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
  load();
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
    build,
    champion,
    thing,
    outline,
    worn,
    status,
    filter,
    searchWords,
    chips,
    ranks,
    given,
    modes,
    mode,
    listMode,
    isPicking,
    pick,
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
    openPicker,
    closePicker,
    again: load,
  };
}
