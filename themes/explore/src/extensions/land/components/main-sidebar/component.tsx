// The main game's root, right: its channel cards, the updater's last check, the visitor's own
// files and the popular files
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import { ChannelCard } from "../channel-card";
import { ChannelCardValues } from "../channel-card-values";
import { ChannelCardValuesPlaceholder } from "../channel-card-values-placeholder";
import { LastCheck } from "../last-check";
import { PlaceholderBar } from "../placeholder-bar";
import { PopularSection } from "../popular-section";
import { YourFiles } from "../your-files";

export interface Props {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  CD: CDGlobal;
}

export const MainSidebar: FunctionComponent<Props> = ({ digest: g, CD }) => {
  const card = (c: "latest" | "pbe", v?: string, b?: string, r?: string, ts?: number) => (
    <ChannelCard game={CD.game} channel={c}>
      {g ? (
        <ChannelCardValues CD={CD} version={v} build={b} updated={ts} />
      ) : (
        <ChannelCardValuesPlaceholder />
      )}
      {(r || !g) && (
        <code class={r ? "channel-card__branch in" : "channel-card__branch"} key={r ? "v" : "s"}>
          {r || <PlaceholderBar />}
        </code>
      )}
    </ChannelCard>
  );
  return (
    <aside class="homegrid__side side">
      <h2>{t("home.channels")}</h2>
      <div class="channel-cards">
        {card("latest", g?.lv, g?.lb, g?.lr, g?.lt)}
        {card("pbe", g?.pv, g?.pb, g?.pr, g?.pt)}
      </div>
      {(!g || g.c) && <LastCheck checkedAt={g?.c} CD={CD} />}
      <YourFiles CD={CD} />
      <PopularSection game={CD.game} CD={CD} class="homegrid__section" />
    </aside>
  );
};

if (import.meta.env.MODE === "development") MainSidebar.displayName = "MainSidebar";
