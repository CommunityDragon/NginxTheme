// A channel's card in a root's sidebar, on that channel's art: its name and folder, then its values
import GAMES from "virtual:cd-games-land";
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../core/i18n";

/** ChannelCard's props */
export interface ChannelCardProps {
  /** the game */
  game: string;
  /** the channel */
  channel: "latest" | "pbe";
  /** its values */
  children: ComponentChildren;
}

/** a channel's card, on its art: name and folder over its values */
export const ChannelCard: FunctionComponent<ChannelCardProps> = ({ game, channel, children }) => {
  const [art, position] = GAMES[game].cards[channel];
  return (
    <a
      class="channel-card"
      href={`/${game}/${channel}/`}
      style={`--art:url(${art});--ap:${position}/cover`}
    >
      <span class="channel-card__title">
        <span class={channel === "pbe" ? "dot pbe" : "dot"} />
        <b>{channel === "latest" ? t("games.live") : "PBE"}</b>
        <code>{channel}/</code>
      </span>
      {children}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ChannelCard.displayName = "ChannelCard";
}
