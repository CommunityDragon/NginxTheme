// The sets of Teamfight Tactics and their patches, and the way from one to another. The versions of its own
// client are on the server, those from its time in League's do not change any more (lib/tft-old-sets).

import { computed, type ReadonlySignal, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { pageAddress } from "../../../lib/page-address.ts";
import { pageUrl } from "../../../lib/page-url.ts";
import { askService } from "../../../lib/service.ts";
import { OLD_SETS, oldSetOf } from "../../../lib/tft-old-sets.ts";
import { setLocale } from "../../../lib/tft-set.ts";
import { byVersion, TEST_SERVER, versionShown, versionsOf } from "../../../lib/versions.ts";
import { viewRoot } from "../../../lib/view-root.ts";
import { addressOf, KINDS, type Kind, type Picks } from "./address.ts";

/** a set with the folders of its versions, the newest first: "tft/19.2", "lol/12.4" */
export interface SetOfPatches {
  /** "19", "6.5" */
  set: string;
  versions: string[];
}

const ALL_OLD_SETS: SetOfPatches[] = OLD_SETS.map(({ set, patches }) => ({
  set,
  versions: patches.map((patch) => `lol/${patch}`),
}));

/** All sets, the newest first. A version of its own client begins with its set, but the test server can
 *  be a set ahead: `testSet` is what it has, "" when nobody knows */
export function setsWith(ownVersions: string[], testSet = ""): SetOfPatches[] {
  const newest = ownVersions.find((name) => name !== TEST_SERVER)?.split(".")[0] ?? "";
  const own = new Map<string, string[]>();
  for (const name of ownVersions) {
    const set = name === TEST_SERVER ? testSet || newest : name.split(".")[0];
    own.set(set, [...(own.get(set) ?? []), `tft/${name}`]);
  }
  return [...own].map(([set, versions]) => ({ set, versions })).concat(ALL_OLD_SETS);
}

/** what sets are called, by their number */
export type SetNames = Record<string, string>;

/** "Neon Nights". A set that came after the dictionaries has the name that the game's files say, and none before */
export function titleOfSet(set: string, t: Translate, inFiles: SetNames = {}) {
  const key = `set_${set.replace(".", "_")}`;
  const title = t(key);
  return title === key ? inFiles[set] : title;
}

/** "Set 6.5 · Neon Nights" */
export const nameOfSet = (set: string, t: Translate, inFiles?: SetNames) =>
  [t("set", { n: set }), titleOfSet(set, t, inFiles)].filter(Boolean).join(" · ");

/** where the names of all sets of its own client are; the test server is the first to know a new one */
const NAMES_FILE = `/tft/${TEST_SERVER}/cdragon/sets`;

const loadNames = async (ended: AbortSignal): Promise<SetNames> => {
  const url = `${NAMES_FILE}/${setLocale(`tft/${TEST_SERVER}`)}.json`;
  const { sets } = await askService<{ sets: { set: number; name: string }[] }>(url, ended);
  return Object.fromEntries(sets.map(({ set, name }) => [String(set), name]));
};

/** since which patch League's files have them: augments came with set 6, the odds were not in there before */
const IN_LEAGUE_SINCE: Partial<Record<Kind, string>> = { augments: "11.22", shop: "10.22" };

/** what a version has a page for, as far as its name says */
export function kindsOf(version: string) {
  const [, patch] = version.split("/");
  const isThere = (kind: Kind) => byVersion(patch, IN_LEAGUE_SINCE[kind] ?? "0") >= 0;
  return oldSetOf(version) ? KINDS.filter(isThere) : KINDS;
}

/** the folder of a set's last version, which is what players remember of it */
const lastOf = ({ versions }: SetOfPatches) =>
  versions.find((version) => version !== `tft/${TEST_SERVER}`) ?? versions[0];

/** what the choice is made on */
interface Page {
  /** "tft/latest", "lol/12.4" */
  version: string;
  /** whether the server has the files for a version */
  isShown: (version: string) => boolean;
  /** the number of the set in the files, 0 before they are there */
  setInFiles: ReadonlySignal<number>;
  picks: ReadonlySignal<Picks>;
  /** runs before the page goes to another version */
  leaving: () => void;
}

/** the set and the patch the page is about, and all others */
export function createSetChoice(page: Page, ended: AbortSignal) {
  const [game, channel] = page.version.split("/");
  const isTest = channel === TEST_SERVER;
  const ownVersions = signal<string[]>([]);
  versionsOf("tft", ended).then(
    (all) => {
      ownVersions.value = all.filter((name) => page.isShown(`tft/${name}`));
    },
    () => undefined,
  );

  const names = signal<SetNames>({});
  loadNames(ended).then(
    (known) => {
      names.value = known;
    },
    () => undefined,
  );

  const sets = computed(() =>
    setsWith(ownVersions.value, isTest ? String(page.setInFiles.value || "") : ""),
  );
  /** "tft/19.2" for "tft/latest" */
  const versionInUse = computed(() =>
    game === "tft" ? `tft/${versionShown(ownVersions.value, channel)}` : page.version,
  );
  const shown = computed(() =>
    isTest && page.setInFiles.value === 0
      ? undefined
      : sets.value.find(({ versions }) => versions.includes(versionInUse.value)),
  );

  function goTo(version: string, search: string) {
    const newest = `tft/${versionShown(ownVersions.peek(), "latest")}`;
    page.leaving();
    const home = viewRoot(version === newest ? "tft/latest" : version);
    window.location.assign(pageUrl(home + search));
  }

  return {
    sets,
    /** the names that the files have for them */
    names,
    /** the set that shows, undefined until it is known */
    shown,
    /** the patches of that set */
    versions: computed(() => shown.value?.versions ?? []),
    versionInUse,
    /** the same page in another patch of the set */
    toVersion(version: string) {
      goTo(version, pageAddress.now().search);
    },
    /** the same list in the last patch of another set, which has champions of its own */
    toSet(picked: string) {
      const set = sets.peek().find((one) => one.set === picked);
      if (set) {
        const version = lastOf(set);
        const { kind } = page.picks.peek();
        goTo(
          version,
          addressOf({ kind: kindsOf(version).includes(kind) ? kind : KINDS[0], key: "" }),
        );
      }
    },
  };
}
