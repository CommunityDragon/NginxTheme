// Home, right: every game's next-patch row, soonest first, on a card that sticks beside the feed
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { tn } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import {
  dated,
  estimateNextPatch,
  type PatchEstimate,
  RECENT_PATCHES,
} from "../../state/next-patch";
import { patchOf } from "../../state/patch-history";
import { stick } from "../../state/sticky-card";
import { NextPatchRow } from "../next-patch-row";
import { NextPatchesPlaceholder } from "../next-patches-placeholder";

/** NextPatches's props */
export interface Props {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
}

/** every game's next-patch row, soonest first, on a sticky card */
export const NextPatches: FunctionComponent<Props> = ({ digest, lang, wait }) => {
  const homeData = digest?.hm;
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!digest || !homeData)
    return !digest || wait ? <NextPatchesPlaceholder lang={lang} /> : <div class="np" />;
  const estimates = [
    estimateNextPatch(MAIN, dated(MAIN, digest.p), digest.pv && patchOf(MAIN, digest.pv)),
    ...OTHER.map((game) => {
      const history = digest.y?.[game];
      return estimateNextPatch(
        game,
        dated(game, history?.h || []),
        history?.pb && patchOf(game, history.pb[0]),
        !!history?.u.length,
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
