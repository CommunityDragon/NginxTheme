// Home (/) under the game tiles: every game's recent updates on a timeline (the newest one as a
// spotlight on its game's art, UpdateFeed) and, beside it, when each game should patch next
// (NextPatches, state/next-patch.ts)
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Digest } from "../state/digest";
import { NextPatches } from "./NextPatches";
import { UpdateFeed } from "./UpdateFeed";
import { UpdateFeedPlaceholder } from "./UpdateFeedPlaceholder";

/** Home's props */
export interface HomeProps {
  /** missing: all placeholders */
  digest?: Digest;
  CD: CDGlobal;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
  /** placeholders were on screen, so what replaces them fades in */
  fadeIn?: boolean;
}

/** home under the game tiles: the update feed and the next patches */
export const Home: FunctionComponent<HomeProps> = ({ digest, CD, wait, fadeIn }) => {
  const lang = CD.lang;
  return (
    <section
      class={fadeIn ? "home-feed is-fading-in" : "home-feed"}
      aria-busy={!digest || wait === true}
    >
      <div>
        <div class="home-feed__header">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
        </div>
        {digest ? (
          <UpdateFeed digest={digest} lang={lang} wait={wait} />
        ) : (
          <UpdateFeedPlaceholder />
        )}
      </div>
      <aside>
        <div class="home-feed__header">
          <h2>{t("land.next")}</h2>
          <p class="lead">{t("land.nextLead")}</p>
        </div>
        <div>
          <NextPatches digest={digest} lang={lang} wait={wait} />
        </div>
      </aside>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Home.displayName = "Home";
}
