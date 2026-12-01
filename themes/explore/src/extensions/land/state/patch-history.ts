// A game's patch list as home and its landing read it: one entry per patch, dated by its first
// folder, backfills set apart
import GAMES, { OTHER } from "virtual:cd-games-land";
import type { Digest, PatchEntry, PatchHistory } from "./digest";
import type { GameFolders } from "./game";
import { compareVersions, majorOf } from "./listing";

/** the patch a folder is a build of (its game's version.patch): "13.10.00.5893614" of 13.10,
 *  "18.7.0" of 18.7, "7.11.16" of 7.11 */
export const patchOf = (game: string, folder: string) =>
  (GAMES[game].patchPattern || /^\d+\.\d+/).exec(folder)?.[0] || folder;

/** one entry per patch, at its first build; pbe/'s folder only once it is live too (a test build is
 *  not a patch yet). Going down the versions the dates must go back in time: a folder newer than a
 *  later patch's was exported after it (a backfill), so its date is not when it shipped */
function patchHistory(game: string, folders: GameFolders, liveFolder?: string): PatchHistory {
  const { firstBuilds, pbeFolder } = firstBuildsOf(game, folders, liveFolder);
  const { dated, backfilled } = splitBackfills(firstBuilds);
  const liveMajor = majorOf(liveFolder || folders.p[0][0]);
  return {
    dated,
    backfilled,
    pbeFolder,
    folderCount: folders.p.length,
    shape: landingShape(folders.p, liveMajor),
  };
}

/** each patch's first build, and pbe/'s folder while it is not live */
function firstBuildsOf(game: string, folders: GameFolders, liveFolder: string | undefined) {
  const firstBuilds = new Map<string, PatchEntry>();
  let pbeFolder: PatchHistory["pbeFolder"];
  for (const [folder, time] of folders.p) {
    const isPbeOnly = Boolean(folders.pt) && time === folders.pt && folder !== liveFolder;
    if (isPbeOnly) {
      if (pbeFolder === undefined) {
        pbeFolder = [folder, time];
      }
      continue;
    }

    const patch = patchOf(game, folder);
    const first = firstBuilds.get(patch);
    if (!first || time < first[1]) {
      firstBuilds.set(patch, [patch, time, folder]);
    }
  }
  return { firstBuilds: [...firstBuilds.values()], pbeFolder };
}

/** the patches, newest first, split into the dated ones and the backfills: dated after a newer
 *  patch */
function splitBackfills(firstBuilds: PatchEntry[]) {
  const dated: PatchEntry[] = [];
  const backfilled: PatchEntry[] = [];
  let oldest = Number.POSITIVE_INFINITY;
  for (const entry of firstBuilds.sort((a, b) => compareVersions(b[0], a[0]))) {
    if (entry[1] <= oldest) {
      dated.push(entry);
      oldest = entry[1];
    } else {
      backfilled.push(entry);
    }
  }
  return { dated, backfilled };
}

/** the landing's shape: tiles for the folders of the live major version and newer, and one
 *  folded row per earlier major version */
function landingShape(
  folderList: GameFolders["p"],
  liveMajor: number,
): [tiles: number, foldedRows: number] {
  const olderMajors = folderList
    .map(([folder]) => majorOf(folder))
    .filter((major) => major < liveMajor);
  return [folderList.length - olderMajors.length, new Set(olderMajors).size];
}

/** every other game's patch list, from its folders and its live folder */
export const patchHistories = (
  folders: Record<string, GameFolders>,
  live: Digest["liveFolders"],
) => {
  const histories: Digest["histories"] = {};
  for (const game of OTHER) {
    if (folders[game].p.length) {
      histories[game] = patchHistory(game, folders[game], live[game]?.[0]);
    }
  }
  return histories;
};
