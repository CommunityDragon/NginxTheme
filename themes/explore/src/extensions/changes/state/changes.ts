// The page's state as signals: the patches to pick from, what the picked one changed in its lists, and the
// history of a champion or another thing, in a sheet over them.

import { batch, computed, effect, signal } from "@preact/signals";
import { type Moment, thingHistory } from "../../../lib/changes/files";
import { patchName, versionName } from "../../../lib/changes/names";
import { momentsWithNames } from "../../../lib/changes/own-names";
import { loadRiotNames } from "../../../lib/changes/riot-names";
import { isGuestIn } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { loadAllChanged } from "../../../lib/match-numbers";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { onceEach } from "../../../lib/once-each";
import { createOneFile } from "../../../lib/one-file";
import { pageAddress } from "../../../lib/page-address";
import { ServiceError } from "../../../lib/service";
import { createSheetSwitch } from "../../../lib/sheet-switch";
import { stepsIn } from "../../../lib/thing-steps";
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
  EVERY_TEXT,
  gameHasChampions,
  gameHasTexts,
  historyOf,
  type Picks,
  pageAt,
  picksInAddress,
  TABS,
  type Tab,
  tabOf,
  wordInAddress,
} from "./address";
import { type ChampionList, loadChampions } from "./champions";
import { createFileList } from "./changed-files";
import {
  type BuildInfo,
  buildList,
  changesFolder,
  type PatchChanges,
  type PatchInfo,
  patchList,
} from "./files";
import { nearestIn } from "./fitting";
import { buildName, entryName } from "./names";
import { changesWithNames } from "./own-names";
import { entriesIn, partsOf } from "./parts";
import { gameIn } from "./places";
import { createTextList } from "./text-list";
import type { TextFilters } from "./texts";
import { type Subject, subjectAt } from "./thing";

/** `none`: nobody compared this patch */
export type Status = "waiting" | "done" | "none" | "failed";

export type Changes = ReturnType<typeof createChanges>;

const NOT_FOUND = 404;
export const TEST_SERVER = "pbe";
/** how long after the last letter the address has it: browsers refuse one for every letter */
const ADDRESS_AFTER_MS = 300;

const NOTHING_PICKED: Picks = { champion: "", thing: "", build: "", files: "" };

/** the changes of one patch ("lol/16.24"), or of a champion or another thing through all patches */
export function createChanges(folder: string, t: Translate, ended: AbortSignal) {
  const game = gameIn(folder);
  const [, channel] = folder.split("/");
  /** the game when the folder is another one's: Teamfight Tactics below a patch of League */
  const guest = isGuestIn(folder, game) ? game : "";
  const picks = signal<Picks>(picksInAddress(game));
  /** what stands under a history: the page it came up over, or the list its thing is from */
  const under = signal<Picks>(pageUnder(picks.peek()));
  const tab = computed(() => tabOf(under.value));
  const patches = signal<PatchInfo[]>([]);
  /** of the test server, on its own page */
  const builds = signal<BuildInfo[]>([]);
  const champions = signal<ChampionList>({ list: [] });
  const patch = signal<PatchChanges | undefined>(undefined);
  const history = signal<Moment[] | undefined>(undefined);
  /** the thing the history is of, when that is no champion */
  const subject = signal<Subject | undefined>(undefined);
  const status = signal<Status>("waiting");
  const historyStatus = signal<Status>("waiting");
  const filter = signal(wordInAddress());
  let depth = pageDepth();
  let running: AbortController | undefined;
  let runningHistory: AbortController | undefined;

  /** the patch's number: latest is the newest one that is live */
  const live = computed(() => patches.value.find((one) => one.patch !== TEST_SERVER)?.patch);
  const version = computed(() => (channel === "latest" ? (live.value ?? "") : channel));
  /** how the game writes a version of the list */
  const nameOfVersion = (one: string) =>
    versionName(
      game,
      one,
      patches.value.map((info) => info.patch),
    );
  const champion = computed(() =>
    champions.value.list.find(({ key }) => key === picks.value.champion),
  );

  const want = onceEach({
    champions: async () => {
      champions.value = gameHasChampions(game) ? await loadChampions(game, ended) : { list: [] };
    },
  });
  /** none when their list does not load */
  const championsReady = () =>
    want("champions").then(
      () => champions.peek().list,
      () => [],
    );
  /** what VALORANT's versions changed of its numbers, which another page shows */
  const matchNumbers = createOneFile(() => loadAllChanged(ended), ended);
  const texts = createTextList(
    { version, picks: under, word: filter, champions: championsReady },
    ended,
  );

  const open = computed(() => under.value.files);
  /** the changed files; a list for each patch and build */
  const files = computed(() => {
    const { patch: name, build } = patch.value ?? {};
    return name === undefined
      ? undefined
      : createFileList({ folder: changesFolder(game, name, build), open, word: filter }, ended);
  });
  effect(() => {
    if (tab.value === "files") {
      files.value?.load();
    }
  });

  /** the address of other picks on this page */
  const addressHere = (picked: Partial<Picks>, word = "") => addressOf(picked, word, guest);

  /** the page's address says what shows, without a new entry in the history */
  function writeAddress() {
    // the last letters can be typed just before another page opens
    if (!ended.aborted) {
      const address = addressHere(picks.peek(), filter.peek());
      pageAddress.write(address);
    }
  }

  /** shows a page or a history, whose data is on its way then */
  function show(after: Picks) {
    const before = picks.peek();
    batch(() => {
      picks.value = after;
      if (historyOf(after) === "") {
        under.value = after;
      } else if (historyOf(after) !== historyOf(before)) {
        loadHistory();
      }
    });
  }

  /** the history of a champion or a thing, in the sheet */
  function openHistory(of: Partial<Picks>, isBack = false) {
    const before = picks.peek();
    newPage();
    depth = pageDepth();
    const change = () => {
      show({ ...NOTHING_PICKED, ...of });
      writeAddress();
    };
    slideTo(directionOf({ key: historyOf(before) }, { key: "-" }, isBack), change, toTop);
  }

  /** the lists lie beside each other as their names do */
  function showTab(to: Tab) {
    const from = tab.peek();
    if (to === from) {
      return;
    }
    const { build } = under.peek();
    newPage();
    depth = pageDepth();
    const change = () => {
      filter.value = "";
      show({
        ...NOTHING_PICKED,
        build,
        texts: to === "texts" ? EVERY_TEXT : undefined,
        list: to === "files" || to === "champions" ? to : undefined,
      });
      writeAddress();
    };
    const isBefore = TABS.indexOf(to) < TABS.indexOf(from);
    slideTo(isBefore ? "back" : "forward", change, toTop);
  }

  /** from a history to what is under it */
  const close = () =>
    leaveSheet(() => {
      newPage();
      depth = pageDepth();
      slideTo("down", () => {
        show(under.peek());
        writeAddress();
      });
    });

  /** a folder of the changed files */
  function openFolder(folder: string) {
    const { build } = under.peek();
    picks.value = { ...NOTHING_PICKED, build, files: folder, list: "files" };
    under.value = picks.peek();
    filter.value = "";
    window.history.pushState(window.history.state, "");
    pageAddress.write(addressHere(picks.peek()));
  }

  async function loadHistory() {
    runningHistory?.abort();
    runningHistory = new AbortController();
    const { signal: stopped } = runningHistory;
    const { thing } = picks.peek();
    const asked = historyOf(picks.peek());
    batch(() => {
      history.value = undefined;
      subject.value = undefined;
      historyStatus.value = "waiting";
    });

    try {
      const moments = await momentsWithNames(
        { game, version: channel, place: asked },
        thingHistory(game, asked, stopped),
        stopped,
      );
      // the name of a champion is in their list
      const found = thing && (await subjectAt(game, moments[0].patch, thing, stopped));
      stopped.throwIfAborted();
      batch(() => {
        subject.value = found || undefined;
        history.value = moments;
        historyStatus.value = "done";
      });
    } catch (error) {
      if (!stopped.aborted) {
        historyStatus.value = statusOf(error);
      }
    }
  }

  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    status.value = "waiting";
    try {
      if (version.value) {
        const { build } = under.peek();
        patch.value = await changesWithNames(game, version.value, build, stopped);
      }
      status.value = patch.value ? "done" : "none";
    } catch (error) {
      if (!stopped.aborted) {
        status.value = statusOf(error);
      }
    }
  }

  async function start() {
    status.value = "waiting";
    championsReady();
    if (game === "val") {
      matchNumbers.want();
    }
    try {
      const [allPatches, allBuilds] = await Promise.all([
        patchList(game, ended),
        channel === TEST_SERVER ? buildList(game, ended) : [],
        loadRiotNames(),
      ]);
      builds.value = allBuilds;
      patches.value = allPatches;
      await load();
    } catch {
      if (!ended.aborted) {
        status.value = "failed";
      }
    }
  }

  /** another choice of a filter of the page */
  function narrow(change: Partial<Picks>) {
    picks.value = { ...picks.peek(), ...change };
    under.value = picks.peek();
    writeAddress();
  }

  /** another choice of a filter of the texts */
  const narrowTexts = (change: Partial<TextFilters>) =>
    narrow({ texts: { ...(under.peek().texts ?? EVERY_TEXT), ...change } });

  function clearFilters() {
    batch(() => {
      filter.value = "";
      files.peek()?.pickFate();
      narrow({ part: undefined, texts: under.peek().texts && EVERY_TEXT });
    });
  }

  let writing = 0;
  function type(typed: string) {
    filter.value = typed;
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
  }

  const onBack = (event: PopStateEvent) => {
    const before = picks.peek();
    const after = picksInAddress(game);
    const keys = [before, after].map((one) => ({ key: historyOf(one) }));
    const isBack = pageDepth() < depth;
    depth = pageDepth();
    const isPage = keys[1].key === "";
    const change = () =>
      batch(() => {
        // a list has its own text, which the address has for the texts only
        if (isPage && tabOf(after) !== tab.peek()) {
          filter.value = wordInAddress();
        }
        show(after);
      });

    if (keys[0].key === keys[1].key && (!isPage || tabOf(after) === tab.peek())) {
      change();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      change();
      toWhereItWas();
    } else {
      slideTo(directionOf(keys[0], keys[1], isBack), change, scrollBack);
    }
  };
  /** the filters have a sheet of their own (components/ListFilters) */
  const filterSheet = createSheetSwitch("filters", ended, writeAddress);
  window.addEventListener("popstate", onBack, { signal: ended });
  ended.addEventListener(
    "abort",
    () => {
      running?.abort();
      runningHistory?.abort();
    },
    { once: true },
  );

  // ---- what is left of each list, and the way from one of its things to the next ----

  /** the parts of what changed, and the picked one if this patch has it */
  const parts = computed(() => (patch.value ? partsOf(patch.value, game, t) : []));
  const part = computed(() => {
    const { part: picked } = under.value;
    return parts.value.find(({ id }) => id === picked)?.id ?? "";
  });
  const championsFound = computed(() => {
    const word = folded(filter.value.trim());
    return champions.value.list.filter(({ words }) => words.includes(word));
  });
  const entriesFound = computed(() =>
    patch.value ? entriesIn(game, patch.value, { word: filter.value, part: part.value }) : [],
  );
  const found = computed((): readonly unknown[] => {
    switch (tab.value) {
      case "texts":
        return texts.shown.value.shown;
      case "files":
        return files.value?.shown.value.files ?? [];
      case "champions":
        return championsFound.value;
      default:
        return entriesFound.value;
    }
  });
  /** a name that is nearly what was typed, when nothing is found; "" for none */
  const nearest = computed(() => {
    if (tab.value !== "champions") {
      return patch.value ? nearestIn(patch.value, filter.value) : "";
    }
    const names = champions.value.list.map(({ name }) => spelled(name));
    return championsFound.value.length > 0 ? "" : nearestName(filter.value, names);
  });
  const steps = computed(() => {
    const shown = historyOf(picks.value);
    const list: Partial<Picks>[] =
      tab.value === "champions"
        ? championsFound.value.map(({ key }) => ({ champion: key }))
        : entriesFound.value;
    return stepsIn(list, (one) => historyOf({ ...NOTHING_PICKED, ...one }) === shown, openHistory);
  });

  // the tab's title says which patch, or whose history
  const sayWhat = (name: string, params: Record<string, string> = {}) =>
    showSubject(guest ? { name, params: { game: guest, ...params }, game } : { name, params });
  effect(() => {
    if (champion.value) {
      sayWhat(champion.value.name, { champion: champion.value.key });
    } else if (subject.value && historyOf(picks.value)) {
      sayWhat(entryName(subject.value.entry), { of: picks.value.thing });
    } else if (version.value && !historyOf(picks.value)) {
      const { build } = picks.value;
      sayWhat(build ? buildName(build, t) : patchName(nameOfVersion(version.value), t));
    }
  });
  if (historyOf(picks.peek())) {
    loadHistory();
  }
  start();
  return {
    ended,
    game,
    channel,
    version,
    nameOfVersion,
    picks,
    /** what shows under a history */
    under,
    tab,
    tabs: computed(() =>
      TABS.filter((one) => {
        if (one === "texts") {
          // a single build of the test server has no list of them
          return gameHasTexts(game) && !under.value.build;
        }
        return one === "overview" || gameHasChampions(game);
      }),
    ),
    patches,
    builds,
    champions,
    championsFound,
    champion,
    patch,
    matchNumbers: matchNumbers.content,
    history,
    subject,
    status,
    historyStatus,
    texts,
    files,
    parts,
    part,
    /** the text of the list that shows, and the rest that its filters need (components/ListFilters) */
    text: filter,
    found,
    nearest,
    isFiltered: computed(() => {
      const { texts: filters, part: picked } = under.value;
      const { group, fate, hasGenerated } = filters ?? EVERY_TEXT;
      const isPicked = group || fate || hasGenerated || picked || files.value?.fate.value;
      return filter.value.trim() !== "" || Boolean(isPicked);
    }),
    isListed: computed(() => {
      switch (tab.value) {
        case "texts":
          return texts.status.value === "done";
        case "files":
          return files.value?.files.value !== undefined;
        case "champions":
          return champions.value.list.length > 0;
        default:
          return patch.value !== undefined;
      }
    }),
    filterSheet,
    clearFilters,
    steps,
    close,
    /** to the history of a champion or a thing */
    linkToHistory: (of: Partial<Picks>) => ({
      href: addressHere(of),
      onPick: () => openHistory(of),
    }),
    openHistory,
    openFolder,
    addressHere,
    /** the same list of another patch: its texts stay narrowed down */
    pageOfPatch(patchNumber: string) {
      const { texts: filters, list } = under.value;
      const picked = patchNumber === live.value ? "latest" : patchNumber;
      return filters
        ? pageAt(game, picked, { texts: filters }, filter.value)
        : pageAt(game, picked, { list });
    },
    type,
    showTab,
    narrow,
    narrowTexts,
    again: start,
    againHistory: loadHistory,
  };
}

/** the page that a history whose address was opened stands over */
function pageUnder(picks: Picks): Picks {
  if (historyOf(picks) === "") {
    return picks;
  }
  return picks.champion ? { ...NOTHING_PICKED, list: "champions" } : NOTHING_PICKED;
}

function statusOf(error: unknown): Status {
  const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
  return isMissing ? "none" : "failed";
}
