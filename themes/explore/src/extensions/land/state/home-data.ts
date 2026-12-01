// Home's own data, fetched after the patch lists: the main game's new champions and every other
// game's last export
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { Champion, Digest, HomeData } from "./digest";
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
/** in a but not in b; nothing when either list is missing */
const added = (list: ChampionSummary[], before: ChampionSummary[]): Champion[] => {
  if (!list.length || !before.length) return [];
  const knownIds = new Set(before.map((champion) => champion.id));
  return (
    list
      // ids past 10000 are mode variants of existing champions ("Jade_Urgot"): not new champions
      .filter((champion) => champion.id > 0 && champion.id < 1e4 && !knownIds.has(champion.id))
      .slice(0, 12)
      .map((champion) => ({
        id: champion.id,
        name: champion.name,
        portrait: champion.squarePortraitPath,
      }))
  );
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
    ...OTHER.map((game) =>
      folders[game].p.length
        ? fetchJson<Export>(`/${game}/latest/cdragon/export.json`).catch(() => undefined)
        : Promise.resolve(undefined),
    ),
  ]);
  const stats: HomeData["exports"] = {};
  const settledLive: Digest["liveFolders"] = {};
  OTHER.forEach((game, i) => {
    const exported = exports[i];
    const liveFolder = liveDir(folders[game], exported);
    settledLive[game] = liveFolder;
    if (exported && liveFolder)
      stats[game] = {
        files: exported.files,
        bytes: exported.bytes,
        images: exported.outputs?.[".png"],
        took: exported.duration,
        build: build(exported, liveFolder[0])[1],
      };
  });
  return [
    {
      exports: stats,
      newOnLive: added(liveChampions, previousChampions),
      newOnPbe: added(pbeChampions, liveChampions),
    },
    settledLive,
    patchHistories(folders, settledLive),
  ];
}
