// Home's own data, fetched after the patch lists: the main game's new champions and every other
// game's last export
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { Champion, Digest, ExportStats, HomeData } from "./digest";
import { build, type Export, type GameFolders, liveDir } from "./game";
import { fetchJson } from "./listing";
import { patchHistories } from "./patch-history";

/** the main game's client data folder: League's client data, so new champions stay the main game's
 *  alone (no manifest field: no other game has a list like it) */
export const GAME_DATA_DIR = "plugins/rcp-be-lol-game-data/global/default";
type ChampionSummary = { id: number; name: string; squarePortraitPath: string };

const fetchChampions = (channel?: string) =>
  channel
    ? fetchJson<ChampionSummary[]>(
        `/${MAIN}/${channel}/${GAME_DATA_DIR}/v1/champion-summary.json`,
      ).catch(() => [] as ChampionSummary[])
    : Promise.resolve([] as ChampionSummary[]);

/** ids from here on are mode variants of existing champions ("Jade_Urgot"): not new champions */
const VARIANT_ID_MIN = 1e4;
/** at most this many new champions are shown */
const NEW_CHAMPIONS_MAX = 12;

/** in list but not in before; nothing when either list is missing */
const added = (list: ChampionSummary[], before: ChampionSummary[]): Champion[] => {
  if (!list.length || !before.length) {
    return [];
  }

  const knownIds = new Set(before.map((champion) => champion.id));
  return list
    .filter(
      (champion) => champion.id > 0 && champion.id < VARIANT_ID_MIN && !knownIds.has(champion.id),
    )
    .slice(0, NEW_CHAMPIONS_MAX)
    .map((champion) => ({
      id: champion.id,
      name: champion.name,
      portrait: champion.squarePortraitPath,
    }));
};

/** the home data, and each game's live folder settled by its export's version */
export async function fetchHomeData(
  patches: [string, number][],
  folders: Record<string, GameFolders>,
): Promise<[HomeData, Digest["liveFolders"], Digest["histories"]]> {
  const [liveChampions, previousChampions, pbeChampions, ...exports] = await Promise.all([
    fetchChampions("latest"),
    fetchChampions(patches[1]?.[0]),
    fetchChampions("pbe"),
    ...OTHER.map((game) => fetchLiveExport(game, folders[game])),
  ]);

  const stats: HomeData["exports"] = {};
  const settledLive: Digest["liveFolders"] = {};
  OTHER.forEach((game, i) => {
    const exported = exports[i];
    const liveFolder = liveDir(folders[game], exported);
    settledLive[game] = liveFolder;
    if (exported && liveFolder) {
      stats[game] = exportStats(exported, liveFolder[0]);
    }
  });

  const home: HomeData = {
    exports: stats,
    newOnLive: added(liveChampions, previousChampions),
    newOnPbe: added(pbeChampions, liveChampions),
  };
  return [home, settledLive, patchHistories(folders, settledLive)];
}

/** a game's latest/ export, when it has folders at all */
function fetchLiveExport(game: string, gameFolders: GameFolders) {
  if (!gameFolders.p.length) {
    return Promise.resolve(undefined);
  }
  return fetchJson<Export>(`/${game}/latest/cdragon/export.json`).catch(() => undefined);
}

/** an export's counts as home shows them, with the build of its live folder */
function exportStats(exported: Export, liveFolder: string): ExportStats {
  return {
    files: exported.files,
    bytes: exported.bytes,
    images: exported.outputs?.[".png"],
    took: exported.duration,
    build: build(exported, liveFolder)[1],
  };
}
