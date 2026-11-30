// When a game should patch next. The estimate only uses that game's own patch history: the gaps
// between its last RECENT_PATCHES patches, averaged with the newest gap weighing 1, the one before
// DECAY, then DECAY², ...
import GAMES from "virtual:cd-games-land";
import { DAY_MS } from "./format";
import { compareVersions } from "./listing";

const DECAY = 0.8;
/** how many recent patches the estimate reads */
export const RECENT_PATCHES = 20;
// fewer gaps than this are no pace yet (two gaps put VALORANT at "every ~8 days" and weeks late)
const MIN_GAPS = 3;

/** a game's next-patch estimate */
export interface PatchEstimate {
  game: string;
  patchCount: number;
  current?: string;
  since?: number;
  nextVersion?: string;
  averageDays?: number;
  spreadDays?: number;
  next?: number;
  /** older patches without a release date exist: it is not the only one */
  hasUndated?: boolean;
  /** dated, but too few gaps yet for a pace */
  fewGaps?: boolean;
}
/** pbeVersion: the version on PBE, which is the next one when it is newer than the live patch */
export function estimateNextPatch(
  game: string,
  patches: [string, number, ...unknown[]][],
  pbeVersion?: string,
  undated?: boolean,
): PatchEstimate {
  if (!patches.length) return { game, patchCount: 0 };
  const [current, since] = patches[0];
  const base: PatchEstimate = {
    game,
    patchCount: patches.length,
    current,
    since,
    nextVersion:
      pbeVersion && compareVersions(pbeVersion, current) > 0
        ? pbeVersion
        : current.replace(/\d+$/, (last) => `${+last + 1}`),
    hasUndated: undated,
  };
  const allGaps = patches
    .slice(1, RECENT_PATCHES + 1)
    .map(([, time], i) => (patches[i][1] - time) / DAY_MS)
    .filter((gap) => gap > 0);
  // a gap over three times the usual is a hole in the history (versions not exported), not a pace
  const median = [...allGaps].sort((a, b) => a - b)[allGaps.length >> 1];
  const gaps = allGaps
    .filter((gap) => gap <= 3 * median)
    .map((gap, i) => [gap, DECAY ** i] as const);
  if (gaps.length < MIN_GAPS) return { ...base, fewGaps: gaps.length > 0 };
  const totalWeight = gaps.reduce((sum, [, weight]) => sum + weight, 0);
  const average = gaps.reduce((sum, [gap, weight]) => sum + gap * weight, 0) / totalWeight;
  const spread = Math.sqrt(
    gaps.reduce((sum, [gap, weight]) => sum + weight * (gap - average) ** 2, 0) / totalWeight,
  );
  return { ...base, averageDays: average, spreadDays: spread, next: since + average * DAY_MS };
}

/** a game's patches whose dates are when they shipped (version.dated) */
export const dated = <T extends [string, ...unknown[]]>(game: string, patches: T[]) => {
  const firstDated = GAMES[game].dated;
  return firstDated
    ? patches.filter(([version]) => compareVersions(version, firstDated) >= 0)
    : patches;
};
