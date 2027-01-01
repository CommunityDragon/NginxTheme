// The versions of a game as its home page shows them: the same for every game, whether they come from the main
// game's digest or from another one's export folders.
import GAMES from "virtual:cd-games-land";
import type { Channel, Digest, Folder } from "./digest";
import { build, type Export, type Game, liveDir } from "./game";
import { majorOf } from "./listing";

/** what there is of a game */
export interface Releases {
  live: Channel;
  /** none: its test server is not among our files */
  pbe?: Channel;
  /** the folders, newest first */
  folders: Folder[];
  /** the one that latest/ is */
  liveFolder?: string;
  /** the one that pbe/ is, as long as it is not live */
  pbeFolder?: string;
  /** folders whose date is not the version's: exported after a newer one */
  undated: Set<string>;
  /** when the updater last looked for a new one */
  checkedAt?: number;
  /** the folders in latest/, for a game whose popular files are in the one of its set */
  inLatest: string[];
}

/** the main game's */
export const releasesOfMain = (digest: Digest): Releases => ({
  live: digest.live,
  pbe: digest.pbe,
  folders: digest.patches,
  liveFolder: digest.live.version || digest.patches[0][0],
  undated: new Set(),
  checkedAt: digest.checkedAt,
  inLatest: [],
});

/** another game's */
export function releasesOf(id: string, game: Game): Releases {
  const liveFolder = liveDir(game, game.e)?.[0];
  const pbeFolder = game.p.find(
    ([folder, time]) => time === game.pt && folder !== liveFolder,
  )?.[0];
  const hasPbe = game.pt !== undefined || game.pe !== undefined;
  return {
    live: channelOf(game.e, game.lt, liveFolder),
    pbe: hasPbe && GAMES[id].cards.pbe ? channelOf(game.pe, game.pt) : undefined,
    folders: game.p,
    liveFolder,
    pbeFolder,
    undated: undatedFolders(game.p, pbeFolder),
    inLatest: game.f,
  };
}

function channelOf(exported: Export | undefined, changedAt?: number, folder = ""): Channel {
  const [version, buildName] = build(exported, folder);
  return { version, build: buildName, changedAt };
}

/** going down the versions the dates must go back in time, so a folder dated after a newer version's was exported
 *  later (pbe/'s folder aside) */
function undatedFolders(folders: Folder[], pbeFolder?: string) {
  const undated = new Set<string>();
  let oldest = Number.POSITIVE_INFINITY;
  for (const [folder, time] of folders) {
    if (folder === pbeFolder) {
      continue;
    }
    if (time <= oldest) {
      oldest = time;
    } else {
      undated.add(folder);
    }
  }
  return undated;
}

/** the folders of the live major version and newer ones, and those of each earlier one */
export function byMajor({ folders, liveFolder }: Releases) {
  const liveMajor = liveFolder ? majorOf(liveFolder) : 0;
  const current: Folder[] = [];
  const earlier = new Map<number, Folder[]>();
  for (const folder of folders) {
    const major = majorOf(folder[0]);
    if (major >= liveMajor) {
      current.push(folder);
    } else {
      earlier.set(major, [...(earlier.get(major) ?? []), folder]);
    }
  }
  return { current, earlier };
}

/** the newest versions that were live before this one */
export const before = ({ folders, liveFolder, pbeFolder }: Releases, count: number) =>
  folders
    .map(([folder]) => folder)
    .filter((folder) => folder !== liveFolder && folder !== pbeFolder)
    .slice(0, count);
