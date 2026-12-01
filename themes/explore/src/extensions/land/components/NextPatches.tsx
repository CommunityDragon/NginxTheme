// Home, right: every game's next-patch row, soonest first, on a card that sticks beside the feed
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { tn } from "../../../core/i18n";
import type { Digest } from "../state/digest";
import { dated, estimateNextPatch, type PatchEstimate, RECENT_PATCHES } from "../state/next-patch";
import { patchOf } from "../state/patch-history";
import { stick } from "../state/sticky-card";
import { NextPatchesPlaceholder } from "./NextPatchesPlaceholder";
import { NextPatchRow } from "./NextPatchRow";

/** NextPatches's props */
export interface NextPatchesProps {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
}

/** where a row without an estimate sorts: after every estimate, and a game without patches last */
const NO_ESTIMATE_RANK = 9e15;
const NO_PATCH_RANK = 9e16;

/** every game's next-patch row, soonest first, on a sticky card */
export const NextPatches: FunctionComponent<NextPatchesProps> = ({ digest, lang, wait }) => {
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!digest?.home) {
    return !digest || wait ? <NextPatchesPlaceholder lang={lang} /> : <div class="np" />;
  }

  const estimates = [mainEstimate(digest), ...OTHER.map((game) => otherEstimate(digest, game))];
  return (
    <div class="np" ref={stick}>
      {estimates.sort(soonestFirst).map((estimate) => (
        <NextPatchRow estimate={estimate} lang={lang} key={estimate.game} />
      ))}
      <p class="how">{tn("land.npHow", RECENT_PATCHES)}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  NextPatches.displayName = "NextPatches";
}

/** the main game's estimate: its pbe/ may already name the next patch */
function mainEstimate(digest: Digest) {
  return estimateNextPatch(MAIN, dated(MAIN, digest.patches), {
    pbeVersion: digest.pbe.version && patchOf(MAIN, digest.pbe.version),
  });
}

/** another game's estimate, from its patch history */
function otherEstimate(digest: Digest, game: string) {
  const history = digest.histories[game];
  return estimateNextPatch(game, dated(game, history?.dated || []), {
    pbeVersion: history?.pbeFolder && patchOf(game, history.pbeFolder[0]),
    undated: history !== undefined && history.backfilled.length > 0,
  });
}

/** for sort: the soonest estimate first */
function soonestFirst(estimate: PatchEstimate, other: PatchEstimate) {
  return rankOf(estimate) - rankOf(other);
}

/** an estimate's place in the list: when it is due, else after them all */
function rankOf(estimate: PatchEstimate) {
  if (estimate.next) {
    return estimate.next;
  }
  return estimate.patchCount ? NO_ESTIMATE_RANK : NO_PATCH_RANK;
}
