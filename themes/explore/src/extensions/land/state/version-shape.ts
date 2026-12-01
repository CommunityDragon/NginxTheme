// How a game's root lays out its export folders: which are tiles, which fold into a row, and
// whether the column is short enough for the popular folders to go under it
import GAMES from "virtual:cd-games-land";
import { type Game, liveDir } from "./game";
import { majorOf } from "./listing";
import { readDigest } from "./stored-digest";

/** a game's folders as its landing draws them: the live folder's major version and newer as tiles
 *  (TFT's pbe/ 19.1.0 above live 18.7.0), each earlier major version folded into one row (LoR's 0.x
 *  to 6.x, ~90 folders). pbe/'s folder is marked while it is not live, and a folder exported after
 *  a newer one (a backfill: TFT's 18.1.0 to 18.6.0, exported in November 2026) carries the export's
 *  date, not when it shipped: no date for it */
export function shape(game: Game) {
  const liveFolder = liveDir(game, game.e)?.[0] || game.p[0]?.[0];
  const liveMajor = liveFolder ? majorOf(liveFolder) : 0;
  const pbeFolder = game.pt
    ? game.p.find(([folder, time]) => time === game.pt && folder !== liveFolder)?.[0]
    : undefined;
  return {
    liveFolder,
    tiles: game.p.filter(([folder]) => majorOf(folder) >= liveMajor),
    folded: foldedMajors(game.p, liveMajor),
    pbeFolder,
    undated: undatedFolders(game.p, pbeFolder),
  };
}

/** how a game's landing draws its folders (shape) */
export type Layout = ReturnType<typeof shape>;

/** the folders of each major version before the live one's */
function foldedMajors(folders: Game["p"], liveMajor: number) {
  const folded = new Map<number, [string, number][]>();
  for (const entry of folders) {
    const major = majorOf(entry[0]);
    if (major < liveMajor) {
      folded.set(major, [...(folded.get(major) || []), entry]);
    }
  }
  return folded;
}

/** the backfills: going down the versions the dates must go back in time, so a folder dated after
 *  a newer version's was exported later (pbe/'s folder aside) */
function undatedFolders(folders: Game["p"], pbeFolder: string | undefined) {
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

/** before a first fetch, the shape to draw ([tiles, folded rows]): what home last counted for the
 *  game, else its manifest's (version.shape), so the arrival moves nothing */
export const shapeGuess = (CD: CDGlobal, game: string): [number, number] =>
  readDigest(CD)?.histories[game]?.shape || GAMES[game].shape || [1, 0];

/** a short left column (up to four rows of tiles and folded rows): the popular folders go under it
 *  instead of leaving it empty beside a tall sidebar */
export const isFew = ([tiles, rows]: [number, number]) => Math.ceil(tiles / 4) + rows <= 4;
