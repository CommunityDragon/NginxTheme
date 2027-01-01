// The page's state as signals: the list or the shop, the thing that is open in a sheet over it, how many stars a
// champion's numbers are for, what a champion is looked for with in the shop, and what the files have about them.
import { batch, computed, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { type Form, type TablePicks, tableInAddress, withOne } from "../../../lib/number-pages";
import { createSearchWords, queryInAddress, withQuery } from "../../../lib/search-words";
import { createSheetSwitch } from "../../../lib/sheet-switch";
import { oldSetOf } from "../../../lib/tft-old-sets";
import { hasSet, setLocale, setTextLang } from "../../../lib/tft-set";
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
  isList,
  isSamePage,
  KINDS,
  type Kind,
  type ListKind,
  listOf,
  onlyInAddress,
  PARAMETERS,
  type Picks,
  picksInAddress,
  starsInAddress,
} from "./address";
import { createFound } from "./found";
import { waysOf } from "./fourth-star";
import { createLibrary } from "./library";
import { limitsFor, NOTHING_GONE, possible, type Roll, rollInAddress } from "./roll";
import { isInShop } from "./rules";
import { createSetChoice, kindsOf, nameOfSet } from "./sets";

/** what a page starts with */
interface PickOptions {
  /** how the list of champions shows */
  table?: TablePicks;
  /** it comes before the one that shows */
  isBack?: boolean;
}

/** `none`: the set has no such champion, trait, item or augment, or no numbers of a match */
export type Status = "waiting" | "done" | "none" | "failed";

export type SetState = ReturnType<typeof createTftset>;

/** what a page of a kind shows of the others */
const SHOWN_WITH: Record<Kind, ListKind[]> = {
  champions: ["traits"],
  traits: ["champions", "items", "augments"],
  items: ["traits", "champions"],
  augments: ["traits", "champions"],
  shop: ["traits"],
};

/** whether the page has something of the numbers of a match */
const hasRules = ({ kind, key }: Picks) => kind === "shop" || (kind === "champions" && key !== "");

/** the lists lie beside each other as their names do */
const isTowardsStart = (before: Picks, after: Picks) =>
  isList(after) && KINDS.indexOf(after.kind) < KINDS.indexOf(before.kind);

/** the shop has no sheet for the champion that is looked for in it */
const inSheet = (picks: Picks) => ({ key: isList(picks) ? "" : picks.key });

/** how long after the last change the address has it: browsers refuse one for every press */
const ADDRESS_AFTER_MS = 300;

/** champions, traits, items and augments of a version ("tft/latest", "lol/12.4") */
export function createTftset(version: string, t: Translate, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const possibleKinds = kindsOf(version);
  const oldSet = oldSetOf(version);
  const picks = signal<Picks>(picksHere());
  /** the list that shows, or the shop, also under a thing of another one */
  const list = signal<Kind>(picks.peek().kind);
  /** the key of the champion to look for in the shop, "" for none */
  const soughtKey = signal(ownKey("shop"));
  const stars = signal(starsInAddress());
  /** how the list of champions shows, also while one of them does: the way back leads to the same */
  const table = signal<TablePicks>(tableInAddress());
  const asked = signal<Roll>(rollInAddress());
  const isFailed = signal(false);
  const text = signal(queryInAddress());
  /** a stat or a tier the list is narrowed down to, "" for all */
  const only = signal(onlyInAddress(list.peek()));
  const searchWords = createSearchWords(
    { version, locale: setLocale(version), text, folder: oldSet ? "tft/names" : "names" },
    ended,
  );
  /** the list of champions to look for is open over the shop */
  const isPicking = signal(false);
  /** picked in that list, which is still open */
  let chosen = "";
  let depth = pageDepth();
  let writing = 0;
  let loads = 0;

  const champion = computed(() => library.byKey.champions.value.get(ownKey("champions")));
  const trait = computed(() => library.byKey.traits.value.get(ownKey("traits")));
  const item = computed(() => library.byKey.items.value.get(ownKey("items")));
  const augment = computed(() => library.byKey.augments.value.get(ownKey("augments")));
  /** what the page is about, whichever kind it is */
  const thing = computed(() => champion.value ?? trait.value ?? item.value ?? augment.value);

  /** whether the files say how many copies of a champion there are */
  const hasCopies = computed(() => library.champions.value.some(isInShop));
  /** the champion to look for in the shop */
  const sought = computed(() => {
    const picked = library.byKey.champions.value.get(soughtKey.value);
    return picked && isInShop(picked) ? picked : undefined;
  });
  /** what the numbers to look for it with can be, once the files are there */
  const limits = computed(() => {
    const rules = library.rules.value;
    return rules ? limitsFor(rules, sought.value, library.champions.value) : undefined;
  });
  const roll = computed(() => (limits.value ? possible(asked.value, limits.value) : asked.value));
  const choice = createSetChoice(
    { version, isShown: hasSet, setInFiles: library.set, picks, leaving: leave },
    ended,
  );

  const isReady = (shown: Picks) =>
    listsFor(shown.kind).every((one) => library[one].value.length > 0) &&
    (!hasRules(shown) || library.rules.value !== undefined);

  function statusOf(shown: Picks, isThere: boolean): Status {
    if (isReady(shown)) {
      return isThere ? "done" : "none";
    }
    return isFailed.value ? "failed" : "waiting";
  }

  /** of the list or the shop */
  const listStatus = computed(() =>
    statusOf({ kind: list.value, key: "" }, list.value !== "shop" || library.rules.value !== null),
  );
  /** of the thing in the sheet */
  const status = computed(() => statusOf(picks.value, thing.value !== undefined));

  /** a page waits for all it shows, so that nothing moves later */
  function listsFor(kind: Kind) {
    // in some sets an augment takes a champion to its fourth star
    const named = kind === "champions" ? waysOf(library.champions.value) : [];
    const lists = [listOf(kind), ...SHOWN_WITH[kind], ...named.map(({ to }) => to.kind)];
    return [...new Set(lists)].filter((one) => possibleKinds.includes(one));
  }

  /** what the address says, or the champions when the version has nothing of the kind */
  function picksHere(): Picks {
    const said = picksInAddress();
    return possibleKinds.includes(said.kind) ? said : { kind: "champions", key: "" };
  }

  /** the picked one's key when it is of this kind */
  function ownKey(kind: Kind) {
    return picks.value.kind === kind ? picks.value.key : "";
  }

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    window.clearTimeout(writing);
    writing = 0;
    if (!ended.aborted) {
      // a thing of another list than the one under it has nothing to do with its filters
      const isOfList = picks.peek().kind === list.peek();
      const url = addressOf(picks.peek(), {
        only: isOfList ? only.peek() : "",
        stars: stars.peek(),
        roll: roll.peek(),
        table: table.peek(),
      });
      window.history.replaceState(
        window.history.state,
        "",
        withQuery(url, isOfList ? text.peek() : ""),
      );
    }
  }

  /** the same a moment later */
  function writeSoon() {
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(picked: Picks, { table: pickedTable, isBack = false }: PickOptions = {}) {
    const before = picks.peek();
    if (isSamePage(before, picked)) {
      lookFor(picked.key);
      toTop();
      return;
    }
    leave();
    newPage();
    depth = pageDepth();

    const change = () => {
      batch(() => {
        picks.value = picked;
        // the list under a thing stays as it is
        if (isList(picked)) {
          showList(picked);
          table.value = pickedTable ?? table.peek();
        }
      });
      writeAddress();
      load();
    };
    const isBefore = isBack || isTowardsStart(before, picked);
    slideTo(directionOf(inSheet(before), inSheet(picked), isBefore), change, toTop);
  }

  function showList({ kind, key }: Picks) {
    if (kind !== list.peek()) {
      text.value = "";
      only.value = "";
    }
    list.value = kind;
    if (kind === "shop") {
      soughtKey.value = key;
      asked.value = { ...asked.peek(), ...NOTHING_GONE };
    }
  }

  /** from a thing to what it came up over, or to its list when its address was opened */
  function close() {
    leave();
    leaveSheet(() => pick({ kind: list.peek(), key: "" }));
  }

  /** the entry of a page that is left has what was changed on it last */
  function leave() {
    if (writing !== 0) {
      writeAddress();
    }
  }

  /** the champions as tiles, as a table or with a few side by side, each an entry of its own */
  function pickForm(form: Form) {
    newPage();
    depth = pageDepth();
    pickInTable({ form });
    toTop();
  }

  /** another order, or others to compare */
  function pickInTable(change: Partial<TablePicks>) {
    table.value = { ...table.peek(), ...change };
    writeAddress();
  }

  /** the way to a champion that a click shows here and another tab from its address */
  function linkToChampion(key: string) {
    const to: Picks = { kind: "champions", key };
    return { href: addressOf(to, { stars: stars.value }), onPick: () => pick(to) };
  }

  /** from a champion to it side by side with others, those that were picked before */
  function linkBeside(key: string) {
    const to: Picks = { kind: "champions", key: "" };
    const beside: TablePicks = {
      ...table.value,
      form: "side",
      compare: withOne(table.value.compare, key),
    };
    return {
      href: addressOf(to, { stars: stars.value, table: beside }),
      onPick: () => pick(to, { table: beside }),
    };
  }

  function pickStars(picked: number) {
    stars.value = picked;
    writeAddress();
  }

  /** another champion in the shop, which stays where it is */
  function lookFor(key: string) {
    const { kind, key: before } = picks.peek();
    if (kind !== "shop" || key === "" || key === before) {
      return;
    }
    batch(() => {
      picks.value = { kind, key };
      soughtKey.value = key;
      asked.value = { ...asked.peek(), ...NOTHING_GONE };
    });
    writeAddress();
  }

  function setRoll(change: Partial<Roll>) {
    asked.value = { ...roll.peek(), ...change };
    writeSoon();
  }

  function type(typed: string) {
    text.value = typed;
    writeSoon();
  }

  /** a stat or a tier, "" for all */
  function pickOnly(id: string) {
    only.value = id;
    writeAddress();
  }

  function clearFilters() {
    batch(() => {
      text.value = "";
      only.value = "";
    });
    writeAddress();
  }

  /** the list has an entry of its own, so that Back closes it on a phone */
  function openPicker() {
    leave();
    chosen = "";
    window.history.pushState({ ...window.history.state, isPicking: true }, "");
    isPicking.value = true;
  }

  /** with the champion that was picked in it, if one was */
  function closePicker(key = "") {
    if (isPicking.peek()) {
      chosen = key;
      window.history.back();
    }
  }

  /** what the list and the thing over it need */
  async function load() {
    loads += 1;
    const turn = loads;
    const shown = [picks.peek(), { kind: list.peek(), key: "" }];
    const wantLists = () => shown.flatMap(({ kind }) => listsFor(kind)).map(library.want);
    isFailed.value = false;
    try {
      await Promise.all([...wantLists(), ...(shown.some(hasRules) ? [library.want("rules")] : [])]);
      // the champions can name more
      await Promise.all(wantLists());
    } catch {
      isFailed.value = !ended.aborted && turn === loads;
    }
  }

  const onBack = (event: PopStateEvent) => {
    if (isPicking.peek()) {
      isPicking.value = false;
      lookFor(chosen);
      return;
    }
    // the entry that shows now has an address of its own
    window.clearTimeout(writing);
    writing = 0;
    const before = picks.peek();
    const after = picksHere();
    const show = () => {
      batch(() => {
        picks.value = after;
        stars.value = starsInAddress();
        // the address of a thing says nothing about the list under it
        if (isList(after)) {
          showList(after);
          text.value = queryInAddress();
          only.value = onlyInAddress(after.kind);
        }
        if (after.kind === "shop") {
          asked.value = rollInAddress();
        }
        if (after.kind === "champions" && after.key === "") {
          table.value = tableInAddress();
        }
      });
      load();
    };
    const direction = directionOf(inSheet(before), inSheet(after), pageDepth() < depth);
    depth = pageDepth();

    if (isSamePage(before, after)) {
      show();
      if (after.kind !== "shop") {
        toWhereItWas();
      }
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      show();
      toWhereItWas();
    } else {
      slideTo(direction, show, scrollBack);
    }
  };
  const filterSheet = createSheetSwitch("filters", ended, writeAddress);
  window.addEventListener("popstate", onBack, { signal: ended });

  /** those that are picked to stand side by side, as far as the set has them */
  const besideEachOther = computed(() =>
    table.value.compare.flatMap((key) => library.byKey.champions.value.get(key) ?? []),
  );

  const narrowed = {
    ...library,
    version,
    /** from when Teamfight Tactics was a part of League */
    isOld: oldSet !== "",
    /** the lang attribute of the game's texts when they are not in the page's language */
    textLang: setTextLang(version),
    list,
    text,
    only,
    searchWords,
    stars,
    table,
    besideEachOther,
  };

  /** the table of all champions has a title of its own, and so has a comparison */
  function subjectOfTable() {
    const { form } = table.value;
    const compared = form === "side" ? besideEachOther.value : [];
    return {
      name: compared.map(({ name }) => name).join(" · "),
      params: {
        as: form,
        ...(compared.length > 0 && { compare: compared.map(({ key }) => key).join(",") }),
      },
      page: "table",
    };
  }

  // the tab's title says what this is about; an old set is below a patch of League
  const ofOldSet = oldSet ? { page: "old", game: "tft" } : {};
  effect(() => {
    const { kind, key } = picks.value;
    if (kind === "shop") {
      const params = { show: kind, ...(sought.value && { [PARAMETERS.champions]: key }) };
      showSubject({ ...ofOldSet, name: sought.value?.name ?? "", params, page: kind });
    } else if (key === "" && kind === "champions" && table.value.form !== "" && !oldSet) {
      showSubject(subjectOfTable());
    } else if (key === "") {
      showSubject(oldSet ? { ...ofOldSet, name: nameOfSet(oldSet, t), params: {} } : undefined);
    } else if (thing.value) {
      showSubject({ ...ofOldSet, name: thing.value.name, params: { [PARAMETERS[kind]]: key } });
    }
  });
  load();
  // whether there is a shop to show; a page that needs it says when it fails
  library.want("rules").catch(() => undefined);

  return {
    ...narrowed,
    ...createFound(narrowed, t),
    choice,
    /** what the page has: some versions have no numbers of a match */
    kinds: computed(() =>
      possibleKinds.filter((kind) => kind !== "shop" || library.rules.value !== null),
    ),
    picks,
    status,
    listStatus,
    isListed: computed(() => listStatus.value === "done"),
    /** something is typed or picked that the list is narrowed down by */
    isFiltered: computed(() => text.value !== "" || only.value !== ""),
    filterSheet,
    champion,
    trait,
    item,
    augment,
    thing,
    hasCopies,
    sought,
    limits,
    roll,
    isPicking,
    pick,
    close,
    type,
    pickOnly,
    clearFilters,
    pickStars,
    pickForm,
    pickInTable,
    linkToChampion,
    linkBeside,
    setRoll,
    openPicker,
    closePicker,
    again: load,
  };
}
