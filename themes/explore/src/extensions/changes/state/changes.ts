// The page's state as signals: the patches to pick from, and what the picked patch or champion's
// history has.
import { batch, computed, effect, signal } from "@preact/signals";
import { type Moment, thingHistory } from "../../../lib/changes/files";
import { patchName, versionName } from "../../../lib/changes/names";
import { momentsWithNames } from "../../../lib/changes/own-names";
import { loadRiotNames } from "../../../lib/changes/riot-names";
import { isGuestIn } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { loadAllChanged } from "../../../lib/match-numbers";
import { onceEach } from "../../../lib/once-each";
import { createOneFile } from "../../../lib/one-file";
import { ServiceError } from "../../../lib/service";
import { newPage, scrollBack, slideTo, toTop, toWhereItWas } from "../../../lib/view-pages";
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
  wordInAddress,
} from "./address";
import { type ChampionList, loadChampions } from "./champions";
import { type BuildInfo, buildList, type PatchChanges, type PatchInfo, patchList } from "./files";
import { buildName, entryName } from "./names";
import { changesWithNames } from "./own-names";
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
  const patches = signal<PatchInfo[]>([]);
  /** of the test server, on its own page */
  const builds = signal<BuildInfo[]>([]);
  const champions = signal<ChampionList>({ list: [] });
  const patch = signal<PatchChanges | undefined>(undefined);
  const history = signal<Moment[] | undefined>(undefined);
  /** the thing the history is of, when that is no champion */
  const subject = signal<Subject | undefined>(undefined);
  const status = signal<Status>("waiting");
  const filter = signal(wordInAddress());
  let running: AbortController | undefined;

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
  const texts = createTextList({ version, picks, word: filter, champions: championsReady }, ended);

  /** the address of other picks on this page */
  const addressHere = (picked: Partial<Picks>, word = "") => addressOf(picked, word, guest);

  function pick(change: Partial<Picks>) {
    const before = picks.value;
    picks.value = { ...NOTHING_PICKED, build: before.build, ...change };
    window.history.pushState(window.history.state, "", addressHere(picks.value));
    if (historyOf(picks.value) !== historyOf(before)) {
      filter.value = "";
      forgetHistory();
      load();
    }
  }

  function forgetHistory() {
    history.value = undefined;
    subject.value = undefined;
  }

  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    const { thing, build } = picks.value;
    const asked = historyOf(picks.value);
    // the way back from a champion may lead to another build than the one that is loaded
    const isLoaded = patch.value !== undefined && (patch.value.build ?? "") === build;
    status.value = "waiting";

    try {
      if (asked) {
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
        });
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

  /** the page's address says what shows of the texts, without a new entry in the history */
  function writeAddress() {
    // the last letters can be typed just before another page opens
    if (texts.isShown.peek() && !ended.aborted) {
      const address = addressHere(picks.peek(), filter.peek());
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
      picks.value = { ...NOTHING_PICKED, texts: isShown ? EVERY_TEXT : undefined };
      const address = addressHere(picks.peek(), filter.peek());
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
      if (historyOf(after) !== historyOf(before)) {
        forgetHistory();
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
  const show = (name: string, params: Record<string, string> = {}) =>
    showSubject(guest ? { name, params: { game: guest, ...params }, game } : { name, params });
  effect(() => {
    if (champion.value) {
      show(champion.value.name, { champion: champion.value.key });
    } else if (subject.value) {
      show(entryName(subject.value.entry), { of: picks.value.thing });
    } else if (version.value && !historyOf(picks.value)) {
      const { build } = picks.value;
      show(build ? buildName(build, t) : patchName(nameOfVersion(version.value), t));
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
    matchNumbers: matchNumbers.content,
    history,
    subject,
    status,
    filter,
    texts,
    /** a single build of the test server has no list of them */
    hasTexts: computed(() => gameHasTexts(game) && !picks.value.build && !historyOf(picks.value)),
    addressHere,
    /** the same page of another patch: its texts stay narrowed down */
    pageOfPatch(patchNumber: string) {
      const { texts: filters } = picks.value;
      const picked = patchNumber === live.value ? "latest" : patchNumber;
      return filters
        ? pageAt(game, picked, { texts: filters }, filter.value)
        : pageAt(game, picked);
    },
    type,
    pick,
    showTexts,
    narrowTexts,
    again: start,
  };
}
