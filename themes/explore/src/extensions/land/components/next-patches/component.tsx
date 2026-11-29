// Home, right: every game's next-patch row, soonest first, on a card that sticks beside the feed
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { tn } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import { dated, KEEP, type M, model } from "../../state/next-patch";
import { patchOf } from "../../state/patch-history";
import { stick } from "../../state/sticky-card";
import { NextPatchRow } from "../next-patch-row";
import { NextPatchesPlaceholder } from "../next-patches-placeholder";

export interface Props {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
}

export const NextPatches: FunctionComponent<Props> = ({ digest: g, lang: l, wait }) => {
  const hm = g?.hm;
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!g || !hm) return !g || wait ? <NextPatchesPlaceholder lang={l} /> : <div class="np" />;
  const ms = [
    model(MAIN, dated(MAIN, g.p), g.pv && patchOf(MAIN, g.pv)),
    ...OTHER.map((k) => {
      const y = g.y?.[k];
      return model(k, dated(k, y?.h || []), y?.pb && patchOf(k, y.pb[0]), !!y?.u.length);
    }),
  ];
  const rank = (m: M) => m.next || (m.n ? 9e15 : 9e16);
  return (
    <div class="np" ref={stick}>
      {ms
        .sort((a, b) => rank(a) - rank(b))
        .map((m) => (
          <NextPatchRow estimate={m} lang={l} key={m.k} />
        ))}
      <p class="how">{tn("land.npHow", KEEP)}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development") NextPatches.displayName = "NextPatches";
