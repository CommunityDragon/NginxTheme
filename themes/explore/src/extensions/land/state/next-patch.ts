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

/** a gap over this many times the median is a hole in the history (versions not exported), not
 *  a pace */
const HOLE_FACTOR = 3;

/** a gap between two patches (days) and its weight in the average */
type WeightedGap = readonly [gap: number, weight: number];

/** what else tells a game's next patch */
export interface EstimateHints {
  /** the version on PBE, which is the next one when it is newer than the live patch */
  pbeVersion?: string;
  /** older patches without a release date exist */
  undated?: boolean;
}

/** when the game's next patch should come, from the gaps between its recent patches */
export function estimateNextPatch(
  game: string,
  patches: [string, number, ...unknown[]][],
  { pbeVersion, undated }: EstimateHints = {},
): PatchEstimate {
  if (!patches.length) {
    return { game, patchCount: 0 };
  }

  const [current, since] = patches[0];
  const base: PatchEstimate = {
    game,
    patchCount: patches.length,
    current,
    since,
    nextVersion: nextVersionOf(current, pbeVersion),
    hasUndated: undated,
  };
  const gaps = weightedGaps(patches);
  if (gaps.length < MIN_GAPS) {
    return { ...base, fewGaps: gaps.length > 0 };
  }

  const { average, spread } = paceOf(gaps);
  return { ...base, averageDays: average, spreadDays: spread, next: since + average * DAY_MS };
}

/** PBE's version when it is newer than the live patch, else the live patch's last number plus 1 */
function nextVersionOf(current: string, pbeVersion: string | undefined) {
  if (pbeVersion && compareVersions(pbeVersion, current) > 0) {
    return pbeVersion;
  }
  return current.replace(/\d+$/, (last) => `${Number(last) + 1}`);
}

/** the gaps between the recent patches, newest first, without the holes; weights by DECAY */
function weightedGaps(patches: [string, number, ...unknown[]][]): WeightedGap[] {
  const allGaps = patches
    .slice(1, RECENT_PATCHES + 1)
    .map(([, time], i) => (patches[i][1] - time) / DAY_MS)
    .filter((gap) => gap > 0);
  const median = [...allGaps].sort((a, b) => a - b)[Math.floor(allGaps.length / 2)];
  return allGaps
    .filter((gap) => gap <= HOLE_FACTOR * median)
    .map((gap, i) => [gap, DECAY ** i] as const);
}

/** the gaps' weighted average and spread (days) */
function paceOf(gaps: WeightedGap[]) {
  const totalWeight = gaps.reduce((sum, [, weight]) => sum + weight, 0);
  const average = gaps.reduce((sum, [gap, weight]) => sum + gap * weight, 0) / totalWeight;
  const spread = Math.sqrt(
    gaps.reduce((sum, [gap, weight]) => sum + weight * (gap - average) ** 2, 0) / totalWeight,
  );
  return { average, spread };
}

/** a game's patches whose dates are when they shipped (version.dated) */
export const dated = <T extends [string, ...unknown[]]>(game: string, patches: T[]) => {
  const firstDated = GAMES[game].dated;
  return firstDated
    ? patches.filter(([version]) => compareVersions(version, firstDated) >= 0)
    : patches;
};
