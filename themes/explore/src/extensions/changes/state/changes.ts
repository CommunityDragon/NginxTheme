// The page's state as signals: the patches to pick from, and what the picked patch or champion's
// history has.
import { computed, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import { ServiceError } from "../../../lib/service";
import { showSubject } from "../../../lib/view-subject";
import { addressOf, type Picks, picksInAddress } from "./address";
import {
  championHistory,
  type Moment,
  type PatchChanges,
  type PatchInfo,
  patchChanges,
  patchList,
} from "./files";
import { patchName } from "./names";

/** `none`: nobody compared this patch */
export type Status = "waiting" | "done" | "none" | "failed";

/** a champion to pick */
export interface Champion {
  key: string;
  name: string;
  icon: string;
  /** what the filter looks in */
  words: string;
}

export type Changes = ReturnType<typeof createChanges>;

const NOT_FOUND = 404;
const TEST_SERVER = "pbe";

/** the changes of one patch ("lol/16.24"), or of a champion through all patches */
export function createChanges(folder: string, t: Translate, ended: AbortSignal) {
  const channel = folder.split("/")[1];
  const picks = signal<Picks>(picksInAddress());
  const patches = signal<PatchInfo[]>([]);
  const champions = signal<{ list: Champion[]; lang?: string }>({ list: [] });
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
    picks.value = { champion: "", files: "", ...change };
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
    const { champion: asked } = picks.value;
    status.value = "waiting";
    try {
      if (asked) {
        history.value = await championHistory(asked, stopped);
      } else if (!patch.value && version.value) {
        patch.value = await patchChanges(version.value, stopped);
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
    loadChampions().then(
      (found) => {
        champions.value = found;
      },
      () => undefined,
    );
    try {
      patches.value = await patchList(ended);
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
      showSubject({ name: patchName(version.value, t), params: {} });
    }
  });
  start();
  return {
    ended,
    channel,
    version,
    picks,
    patches,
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

interface Summary {
  id: number;
  name: string;
  description?: string;
  alias: string;
  squarePortraitPath: string;
}

/** the champions with their names in the page's language */
async function loadChampions() {
  const latest = "lol/latest";
  const [rows, locale] = await getLocalized<Summary[]>(
    `${gameDataRoot(latest)}v1/champion-summary.json`,
  );
  const lang = langAttributeOf(locale);
  const isChinese = window.CD.lang.startsWith("zh");
  // the copies of champions for a game mode have the same names
  const list = rows
    .filter(({ id, alias }) => id > 0 && !alias.includes("_"))
    .map(({ alias, name, description = "", squarePortraitPath }) => ({
      key: alias.toLowerCase(),
      name: isChinese ? `${name} ${description}` : name,
      icon: lolGameDataUrl(latest, squarePortraitPath),
      words: `${name} ${description} ${alias}`.toLowerCase(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang || window.CD.lang));
  return { list, lang };
}
