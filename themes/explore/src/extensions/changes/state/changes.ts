// The page's state as signals: the patches to pick from, and what the picked patch or champion's
// history has.
import { batch, computed, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { onceEach } from "../../../lib/once-each";
import { ServiceError } from "../../../lib/service";
import { newPage, scrollBack, slideTo, toTop, toWhereItWas } from "../../../lib/view-pages";
import { showSubject } from "../../../lib/view-subject";
import {
  addressOf,
  EVERY_TEXT,
  gameHasChampions,
  gameHasTexts,
  type Picks,
  picksInAddress,
  wordInAddress,
} from "./address";
import { type ChampionList, loadChampions } from "./champions";
import {
  type BuildInfo,
  buildList,
  championHistory,
  type Moment,
  type PatchChanges,
  type PatchInfo,
  patchList,
} from "./files";
import { buildName, patchName } from "./names";
import { versionName } from "./other-games";
import { changesWithNames } from "./own-names";
import { createTextList } from "./text-list";
import type { TextFilters } from "./texts";

/** `none`: nobody compared this patch */
export type Status = "waiting" | "done" | "none" | "failed";

export type Changes = ReturnType<typeof createChanges>;

const NOT_FOUND = 404;
export const TEST_SERVER = "pbe";
/** how long after the last letter the address has it: browsers refuse one for every letter */
const ADDRESS_AFTER_MS = 300;

/** the changes of one patch ("lol/16.24"), or of a champion through all patches */
export function createChanges(folder: string, t: Translate, ended: AbortSignal) {
  const [game, channel] = folder.split("/");
  const picks = signal<Picks>(picksInAddress(game));
  const patches = signal<PatchInfo[]>([]);
  /** of the test server, on its own page */
  const builds = signal<BuildInfo[]>([]);
  const champions = signal<ChampionList>({ list: [] });
  const patch = signal<PatchChanges | undefined>(undefined);
  const history = signal<Moment[] | undefined>(undefined);
  const status = signal<Status>("waiting");
  const filter = signal(wordInAddress());
  let running: AbortController | undefined;

  /** the patch's number: latest is the newest one that is live */
  const version = computed(() =>
    channel === "latest"
      ? (patches.value.find((one) => one.patch !== TEST_SERVER)?.patch ?? "")
      : channel,
  );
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
  const texts = createTextList({ version, picks, word: filter, champions: championsReady }, ended);

  function pick(change: Partial<Picks>) {
    const before = picks.value;
    picks.value = { champion: "", build: before.build, files: "", ...change };
    history.value = change.champion === before.champion ? history.value : undefined;
    window.history.pushState(window.history.state, "", addressOf(picks.value));
    if (picks.value.champion !== before.champion) {
      filter.value = "";
      load();
    }
  }

  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    const { champion: asked, build } = picks.value;
    // the way back from a champion may lead to another build than the one that is loaded
    const isLoaded = patch.value !== undefined && (patch.value.build ?? "") === build;
    status.value = "waiting";

    try {
      if (asked) {
        history.value = await championHistory(game, asked, stopped);
      } else if (!isLoaded && version.value) {
        patch.value = undefined;
        patch.value = await changesWithNames(game, version.value, build, stopped);
      }
      status.value = asked || patch.value ? "done" : "none";
    } catch (error) {
      if (!stopped.aborted) {
        const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
        status.value = isMissing ? "none" : "failed";
      }
    }
  }

  async function start() {
    status.value = "waiting";
    championsReady();
    try {
      const [allPatches, allBuilds] = await Promise.all([
        patchList(game, ended),
        channel === TEST_SERVER ? buildList(game, ended) : [],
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

  /** the page's address says what shows of the texts, without a new entry in the history */
  function writeAddress() {
    // the last letters can be typed just before another page opens
    if (texts.isShown.peek() && !ended.aborted) {
      const address = addressOf(picks.peek(), filter.peek());
      window.history.replaceState(window.history.state, "", address);
    }
  }

  /** the texts lie beside everything else that changed */
  function showTexts(isShown: boolean) {
    if (isShown === texts.isShown.peek()) {
      return;
    }
    newPage();
    const change = () => {
      picks.value = { champion: "", build: "", files: "", texts: isShown ? EVERY_TEXT : undefined };
      const address = addressOf(picks.peek(), filter.peek());
      window.history.replaceState(window.history.state, "", address);
    };
    slideTo(isShown ? "forward" : "back", change, toTop);
  }

  /** another choice of a filter of the texts */
  function narrowTexts(change: Partial<TextFilters>) {
    picks.value = { ...picks.peek(), texts: { ...(picks.peek().texts ?? EVERY_TEXT), ...change } };
    writeAddress();
  }

  let writing = 0;
  function type(typed: string) {
    filter.value = typed;
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
  }

  const onBack = (event: PopStateEvent) => {
    const before = picks.value;
    const after = picksInAddress(game);
    const change = () => {
      batch(() => {
        picks.value = after;
        filter.value = after.texts ? wordInAddress() : filter.value;
      });
      if (after.champion !== before.champion) {
        history.value = undefined;
        load();
      }
    };

    const isSamePage = (before.texts === undefined) === (after.texts === undefined);
    if (isSamePage) {
      change();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      change();
      toWhereItWas();
    } else {
      slideTo(after.texts ? "forward" : "back", change, scrollBack);
    }
  };
  window.addEventListener("popstate", onBack, { signal: ended });
  ended.addEventListener("abort", () => running?.abort(), { once: true });
  // the tab's title says which patch, or whose history
  effect(() => {
    if (champion.value) {
      showSubject({ name: champion.value.name, params: { champion: champion.value.key } });
    } else if (version.value && !picks.value.champion) {
      const { build } = picks.value;
      const name = build ? buildName(build, t) : patchName(nameOfVersion(version.value), t);
      showSubject({ name, params: {} });
    }
  });
  start();
  return {
    ended,
    game,
    channel,
    version,
    nameOfVersion,
    picks,
    patches,
    builds,
    champions,
    hasChampions: gameHasChampions(game),
    champion,
    patch,
    history,
    status,
    filter,
    texts,
    /** a single build of the test server has no list of them */
    hasTexts: computed(() => gameHasTexts(game) && !picks.value.build && !picks.value.champion),
    /** the same page of another patch: its texts stay narrowed down */
    addressInPatch: computed(() => {
      const { texts: filters } = picks.value;
      return filters ? addressOf({ texts: filters }, filter.value) : addressOf({});
    }),
    type,
    pick,
    showTexts,
    narrowTexts,
    again: start,
  };
}
