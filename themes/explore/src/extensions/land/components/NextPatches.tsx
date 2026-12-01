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

/** every game's next-patch row, soonest first, on a sticky card */
export const NextPatches: FunctionComponent<NextPatchesProps> = ({ digest, lang, wait }) => {
  const home = digest?.home;
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!digest || !home)
    return !digest || wait ? <NextPatchesPlaceholder lang={lang} /> : <div class="np" />;
  const estimates = [
    estimateNextPatch(
      MAIN,
      dated(MAIN, digest.patches),
      digest.pbe.version && patchOf(MAIN, digest.pbe.version),
    ),
    ...OTHER.map((game) => {
      const history = digest.histories[game];
      return estimateNextPatch(
        game,
        dated(game, history?.dated || []),
        history?.pbeFolder && patchOf(game, history.pbeFolder[0]),
        !!history?.backfilled.length,
      );
    }),
  ];
  const rank = (estimate: PatchEstimate) => estimate.next || (estimate.patchCount ? 9e15 : 9e16);
  return (
    <div class="np" ref={stick}>
      {estimates
        .sort((a, b) => rank(a) - rank(b))
        .map((estimate) => (
          <NextPatchRow estimate={estimate} lang={lang} key={estimate.game} />
        ))}
      <p class="how">{tn("land.npHow", RECENT_PATCHES)}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development") NextPatches.displayName = "NextPatches";
