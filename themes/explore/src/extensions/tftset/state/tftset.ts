// The page's state as signals: what is picked, how many stars a champion's numbers are for, and what the
// files have about them.
import { batch, computed, effect, signal } from "@preact/signals";
import { newPage, toTop, toWhereItWas } from "../../../lib/view-pages";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  type Kind,
  PARAMETERS,
  type Picks,
  picksInAddress,
  starsInAddress,
} from "./address";
import { createLibrary } from "./library";

/** `none`: the set has no such champion, trait, item or augment */
export type Status = "waiting" | "done" | "none" | "failed";

export type SetState = ReturnType<typeof createTftset>;

/** what a page of a kind shows of the others */
const SHOWN_WITH: Record<Kind, Kind[]> = {
  champions: ["traits"],
  traits: ["champions", "items", "augments"],
  items: ["traits", "champions"],
  augments: ["traits", "champions"],
};

/** a page waits for all it shows, so that nothing moves later */
const listsFor = (kind: Kind): Kind[] => [kind, ...SHOWN_WITH[kind]];

/** champions, traits, items and augments of a version ("tft/latest") */
export function createTftset(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const picks = signal<Picks>(picksInAddress());
  const stars = signal(starsInAddress());
  const isFailed = signal(false);
  const filter = signal("");
  /** a stat or a tier the overview is narrowed down to, "" for all */
  const only = signal("");

  const champion = computed(() => library.byKey.champions.value.get(ownKey("champions")));
  const trait = computed(() => library.byKey.traits.value.get(ownKey("traits")));
  const item = computed(() => library.byKey.items.value.get(ownKey("items")));
  const augment = computed(() => library.byKey.augments.value.get(ownKey("augments")));
  /** what the page is about, whichever kind it is */
  const thing = computed(() => champion.value ?? trait.value ?? item.value ?? augment.value);

  const status = computed<Status>(() => {
    const { kind, key } = picks.value;
    if (listsFor(kind).every((one) => library[one].value.length > 0)) {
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
    const isChampion = ownKey("champions") !== "";
    const url = addressOf(picks.value, isChampion ? stars.value : 1);
    window.history.replaceState(window.history.state, "", url);
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(picked: Picks) {
    const { kind } = picks.value;
    newPage();
    batch(() => {
      picks.value = picked;
      if (picked.kind !== kind) {
        filter.value = "";
        only.value = "";
      }
    });
    writeAddress();
    toTop();
    load();
  }

  function pickStars(picked: number) {
    stars.value = picked;
    writeAddress();
  }

  async function load() {
    const { kind } = picks.value;
    isFailed.value = false;
    try {
      await Promise.all(listsFor(kind).map(library.want));
    } catch {
      isFailed.value = !ended.aborted && picks.value.kind === kind;
    }
  }

  const onBack = () => {
    batch(() => {
      picks.value = picksInAddress();
      stars.value = starsInAddress();
    });
    load();
    toWhereItWas();
  };
  window.addEventListener("popstate", onBack, { signal: ended });

  // the tab's title says what this is about
  effect(() => {
    const { kind, key } = picks.value;
    if (key === "") {
      showSubject(undefined);
    } else if (thing.value) {
      showSubject({ name: thing.value.name, params: { [PARAMETERS[kind]]: key } });
    }
  });
  load();
  return {
    ...library,
    version,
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
    pick,
    pickStars,
    again: load,
  };
}
