// The page's state as signals: what is picked, how many stars a champion's numbers are for, what a
// champion is looked for with in the shop, and what the files have about them.
import { batch, computed, effect, signal } from "@preact/signals";
import {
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
  isSamePage,
  KINDS,
  type Kind,
  LIST_KINDS,
  type ListKind,
  listOf,
  PARAMETERS,
  type Picks,
  picksInAddress,
  starsInAddress,
} from "./address";
import { createLibrary } from "./library";
import { limitsFor, NOTHING_GONE, possible, type Roll, rollInAddress } from "./roll";
import { isInShop } from "./rules";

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

/** a page waits for all it shows, so that nothing moves later */
const listsFor = (kind: Kind): ListKind[] => [listOf(kind), ...SHOWN_WITH[kind]];

/** whether the page has something of the numbers of a match */
const hasRules = ({ kind, key }: Picks) => kind === "shop" || (kind === "champions" && key !== "");

/** the lists lie beside each other as their names do; one thing lies behind them */
const isTowardsStart = (before: Picks, after: Picks) =>
  after.key === "" && KINDS.indexOf(after.kind) <= KINDS.indexOf(before.kind);

/** how long after the last change the address has it: browsers refuse one for every press */
const ADDRESS_AFTER_MS = 300;

/** champions, traits, items and augments of a version ("tft/latest") */
export function createTftset(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const picks = signal<Picks>(picksInAddress());
  const stars = signal(starsInAddress());
  const asked = signal<Roll>(rollInAddress());
  const isFailed = signal(false);
  const filter = signal("");
  /** a stat or a tier the overview is narrowed down to, "" for all */
  const only = signal("");
  /** the list of champions to look for is open over the shop */
  const isPicking = signal(false);
  /** picked in that list, which is still open */
  let chosen = "";
  let depth = pageDepth();
  let writing = 0;

  const champion = computed(() => library.byKey.champions.value.get(ownKey("champions")));
  const trait = computed(() => library.byKey.traits.value.get(ownKey("traits")));
  const item = computed(() => library.byKey.items.value.get(ownKey("items")));
  const augment = computed(() => library.byKey.augments.value.get(ownKey("augments")));
  /** what the page is about, whichever kind it is */
  const thing = computed(() => champion.value ?? trait.value ?? item.value ?? augment.value);

  /** the champion to look for in the shop */
  const sought = computed(() => {
    const picked = library.byKey.champions.value.get(ownKey("shop"));
    return picked && isInShop(picked) ? picked : undefined;
  });
  /** what the numbers to look for it with can be, once the files are there */
  const limits = computed(() => {
    const rules = library.rules.value;
    return rules ? limitsFor(rules, sought.value, library.champions.value) : undefined;
  });
  const roll = computed(() => (limits.value ? possible(asked.value, limits.value) : asked.value));

  const status = computed<Status>(() => {
    const { kind, key } = picks.value;
    const isListed = listsFor(kind).every((one) => library[one].value.length > 0);
    const isReady = isListed && (!hasRules(picks.value) || library.rules.value !== undefined);
    if (isReady && kind === "shop") {
      return library.rules.value ? "done" : "none";
    }
    if (isReady) {
      return key === "" || thing.value ? "done" : "none";
    }
    return isFailed.value ? "failed" : "waiting";
  });

  /** the picked one's key when it is of this kind */
  function ownKey(kind: Kind) {
    return picks.value.kind === kind ? picks.value.key : "";
  }

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    window.clearTimeout(writing);
    writing = 0;
    if (!ended.aborted) {
      const url = addressOf(picks.peek(), { stars: stars.peek(), roll: roll.peek() });
      window.history.replaceState(window.history.state, "", url);
    }
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(picked: Picks) {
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
        asked.value = { ...asked.peek(), ...NOTHING_GONE };
        if (picked.kind !== before.kind) {
          filter.value = "";
          only.value = "";
        }
      });
      writeAddress();
      load();
    };
    slideTo(isTowardsStart(before, picked) ? "back" : "forward", change, toTop);
  }

  /** the entry of a page that is left has what was changed on it last */
  function leave() {
    if (writing !== 0) {
      writeAddress();
    }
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
      asked.value = { ...asked.peek(), ...NOTHING_GONE };
    });
    writeAddress();
  }

  function setRoll(change: Partial<Roll>) {
    asked.value = { ...roll.peek(), ...change };
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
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

  async function load() {
    const { kind } = picks.peek();
    const lists = listsFor(kind).map(library.want);
    isFailed.value = false;
    try {
      await Promise.all(hasRules(picks.peek()) ? [...lists, library.want("rules")] : lists);
    } catch {
      isFailed.value = !ended.aborted && picks.peek().kind === kind;
    }
  }

  const onBack = (event: PopStateEvent) => {
    if (isPicking.peek()) {
      isPicking.value = false;
      lookFor(chosen);
      return;
    }
    const before = picks.peek();
    const after = picksInAddress();
    const show = () => {
      batch(() => {
        picks.value = after;
        stars.value = starsInAddress();
        asked.value = rollInAddress();
      });
      load();
    };
    const direction = pageDepth() < depth ? "back" : "forward";
    depth = pageDepth();

    if (isSamePage(before, after)) {
      show();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      show();
      toWhereItWas();
    } else {
      slideTo(direction, show, scrollBack);
    }
  };
  window.addEventListener("popstate", onBack, { signal: ended });

  // the tab's title says what this is about
  effect(() => {
    const { kind, key } = picks.value;
    if (kind === "shop") {
      const params = { show: kind, ...(sought.value && { [PARAMETERS.champions]: key }) };
      showSubject({ name: sought.value?.name ?? "", params, page: kind });
    } else if (key === "") {
      showSubject(undefined);
    } else if (thing.value) {
      showSubject({ name: thing.value.name, params: { [PARAMETERS[kind]]: key } });
    }
  });
  load();
  // whether there is a shop to show; a page that needs it says when it fails
  library.want("rules").catch(() => undefined);

  return {
    ...library,
    version,
    /** what the page has: an older version has no numbers of a match */
    kinds: computed(() => (library.rules.value === null ? LIST_KINDS : KINDS)),
    picks,
    stars,
    status,
    filter,
    only,
    champion,
    trait,
    item,
    augment,
    thing,
    sought,
    limits,
    roll,
    isPicking,
    pick,
    pickStars,
    setRoll,
    openPicker,
    closePicker,
    again: load,
  };
}
