// The page's state as signals: the patches to pick from, and what the picked patch or champion's
// history has.
import { computed, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { ServiceError } from "../../../lib/service";
import { showSubject } from "../../../lib/view-subject";
import { addressOf, type Picks, picksInAddress } from "./address";
import { type ChampionList, loadChampions } from "./champions";
import {
  type BuildInfo,
  buildList,
  championHistory,
  changesFolder,
  type Moment,
  type PatchChanges,
  type PatchInfo,
  patchChanges,
  patchList,
} from "./files";
import { buildName, patchName } from "./names";

/** `none`: nobody compared this patch */
export type Status = "waiting" | "done" | "none" | "failed";

export type Changes = ReturnType<typeof createChanges>;

const NOT_FOUND = 404;
export const TEST_SERVER = "pbe";

/** the changes of one patch ("lol/16.24"), or of a champion through all patches */
export function createChanges(folder: string, t: Translate, ended: AbortSignal) {
  const [game, channel] = folder.split("/");
  const picks = signal<Picks>(picksInAddress());
  const patches = signal<PatchInfo[]>([]);
  /** of the test server, on its own page */
  const builds = signal<BuildInfo[]>([]);
  const champions = signal<ChampionList>({ list: [] });
  const patch = signal<PatchChanges | undefined>(undefined);
  const history = signal<Moment[] | undefined>(undefined);
  const status = signal<Status>("waiting");
  const filter = signal("");
  let running: AbortController | undefined;

  /** the patch's number: latest is the newest one that is live */
  const version = computed(() =>
    channel === "latest"
      ? (patches.value.find((one) => one.patch !== TEST_SERVER)?.patch ?? "")
      : channel,
  );
  const champion = computed(() =>
    champions.value.list.find(({ key }) => key === picks.value.champion),
  );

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
        patch.value = await patchChanges(changesFolder(game, version.value, build), stopped);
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
    loadChampions(game, ended).then(
      (found) => {
        champions.value = found;
      },
      () => undefined,
    );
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

  const onBack = () => {
    const before = picks.value.champion;
    picks.value = picksInAddress();
    if (picks.value.champion !== before) {
      history.value = undefined;
      load();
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
      const name = build ? buildName(build, t) : patchName(version.value, t);
      showSubject({ name, params: {} });
    }
  });
  start();
  return {
    ended,
    game,
    channel,
    version,
    picks,
    patches,
    builds,
    champions,
    champion,
    patch,
    history,
    status,
    filter,
    pick,
    again: start,
  };
}
