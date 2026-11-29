// Home (/) under the game tiles: every game's recent updates on a timeline (the newest one as a
// spotlight on its game's art, UpdateFeed) and, beside it, when each game should patch next
// (NextPatches, state/next-patch.ts)
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import { NextPatches } from "../next-patches";
import { UpdateFeed } from "../update-feed";
import { UpdateFeedPlaceholder } from "../update-feed-placeholder";

export interface Props {
  /** missing: all placeholders */
  digest?: Digest;
  CD: CDGlobal;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
  /** placeholders were on screen, so what replaces them fades in */
  fadeIn?: boolean;
}

export const Home: FunctionComponent<Props> = ({ digest: g, CD, wait, fadeIn }) => {
  const l = CD.lang;
  return (
    <section class={fadeIn ? "ru is-fading-in" : "ru"} aria-busy={!g || !!wait}>
      <div>
        <div class="hd">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
        </div>
        {g ? <UpdateFeed digest={g} lang={l} wait={wait} /> : <UpdateFeedPlaceholder />}
      </div>
      <aside>
        <div class="hd">
          <h2>{t("land.next")}</h2>
          <p class="lead">{t("land.nextLead")}</p>
        </div>
        <div>
          <NextPatches digest={g} lang={l} wait={wait} />
        </div>
      </aside>
    </section>
  );
};

if (import.meta.env.MODE === "development") Home.displayName = "Home";
