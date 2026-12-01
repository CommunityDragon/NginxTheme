// A game's patch list as home and its landing read it: one entry per patch, dated by its first
// folder, backfills set apart
import GAMES, { OTHER } from "virtual:cd-games-land";
import type { Digest, PatchEntry, PatchHistory } from "./digest";
import type { GameFolders } from "./game";
import { compareVersions } from "./listing";

/** the patch a folder is a build of (its game's version.patch): "13.10.00.5893614" of 13.10,
 *  "18.7.0" of 18.7, "7.11.16" of 7.11 */
export const patchOf = (game: string, folder: string) =>
  (GAMES[game].patchPattern || /^\d+\.\d+/).exec(folder)?.[0] || folder;
/** one entry per patch, at its first build; pbe/'s folder only once it is live too (a test build is
 *  not a patch yet). Going down the versions the dates must go back in time: a folder newer than a
 *  later patch's was exported after it (a backfill), so its date is not when it shipped */
function patchHistory(game: string, folders: GameFolders, liveFolder?: string): PatchHistory {
  const firstBuilds = new Map<string, PatchEntry>();
  let pbeFolder: PatchHistory["pbeFolder"];
  for (const [folder, time] of folders.p) {
    if (folders.pt && time === folders.pt && folder !== liveFolder) {
      pbeFolder ??= [folder, time];
      continue;
    }
    const patch = patchOf(game, folder);
    const first = firstBuilds.get(patch);
    if (!first || time < first[1]) firstBuilds.set(patch, [patch, time, folder]);
  }
  const dated: PatchEntry[] = [];
  const backfilled: PatchEntry[] = [];
  let oldest = Number.POSITIVE_INFINITY;
  for (const entry of [...firstBuilds.values()].sort((a, b) => compareVersions(b[0], a[0])))
    if (entry[1] <= oldest) {
      dated.push(entry);
      oldest = entry[1];
    } else backfilled.push(entry);
  const liveMajor = +(liveFolder || folders.p[0][0]).split(".")[0];
  const olderMajors = new Set(
    folders.p.map(([folder]) => +folder.split(".")[0]).filter((major) => major < liveMajor),
  );
  return {
    dated,
    backfilled,
    pbeFolder,
    folderCount: folders.p.length,
    shape: [
      folders.p.length - folders.p.filter(([folder]) => +folder.split(".")[0] < liveMajor).length,
      olderMajors.size,
    ],
  };
}
/** every other game's patch list, from its folders and its live folder */
export const patchHistories = (
  folders: Record<string, GameFolders>,
  live: Digest["liveFolders"],
) => {
  const histories: Digest["histories"] = {};
  for (const game of OTHER)
    if (folders[game].p.length)
      histories[game] = patchHistory(game, folders[game], live[game]?.[0]);
  return histories;
};
