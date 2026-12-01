// The main game's root, right: its channel cards, the updater's last check, the visitor's own
// files and the popular files
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Digest } from "../state/digest";
import { ChannelCard } from "./ChannelCard";
import { ChannelCardValues } from "./ChannelCardValues";
import { ChannelCardValuesPlaceholder } from "./ChannelCardValuesPlaceholder";
import { LastCheck } from "./LastCheck";
import { PlaceholderBar } from "./PlaceholderBar";
import { PopularSection } from "./PopularSection";
import { YourFiles } from "./YourFiles";

/** MainSidebar's props */
export interface MainSidebarProps {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  CD: CDGlobal;
}

/** the main game's root, right: channel cards, last check, your files and the popular files */
export const MainSidebar: FunctionComponent<MainSidebarProps> = ({ digest, CD }) => {
  const card = (
    channel: "latest" | "pbe",
    version?: string,
    build?: string,
    branch?: string,
    updatedAt?: number,
  ) => (
    <ChannelCard game={CD.game} channel={channel}>
      {digest ? (
        <ChannelCardValues CD={CD} version={version} build={build} updated={updatedAt} />
      ) : (
        <ChannelCardValuesPlaceholder />
      )}
      {(branch || !digest) && (
        <code
          class={branch ? "channel-card__branch fades-in" : "channel-card__branch"}
          key={branch ? "v" : "s"}
        >
          {branch || <PlaceholderBar />}
        </code>
      )}
    </ChannelCard>
  );
  return (
    <aside class="homegrid__side side">
      <h2>{t("home.channels")}</h2>
      <div class="channel-cards">
        {card("latest", digest?.lv, digest?.lb, digest?.lr, digest?.lt)}
        {card("pbe", digest?.pv, digest?.pb, digest?.pr, digest?.pt)}
      </div>
      {(!digest || digest.c) && <LastCheck checkedAt={digest?.c} CD={CD} />}
      <YourFiles CD={CD} />
      <PopularSection game={CD.game} CD={CD} class="homegrid__section" />
    </aside>
  );
};

if (import.meta.env.MODE === "development") MainSidebar.displayName = "MainSidebar";
