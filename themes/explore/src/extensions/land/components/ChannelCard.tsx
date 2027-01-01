// What is live (or on the test server) on a game's home page, on that channel's art: its version and build, and when
// it came. Each value is a new element (its key) once it is there, so it fades in (.fades-in)
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import type { Channel } from "../state/digest";
import { when } from "../state/format";
import { PlaceholderBar } from "./PlaceholderBar";

/** ChannelCard's props */
export interface ChannelCardProps {
  game: string;
  channel: "latest" | "pbe";
  /** missing until it is read */
  state?: Channel;
  CD: CDGlobal;
}

/** a link to the channel's files */
export const ChannelCard: FunctionComponent<ChannelCardProps> = ({ game, channel, state, CD }) => {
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
      </span>
      <span class="channel-card__version num fades-in" key={state ? "version" : "bar"}>
        {state ? state.version || t("land.notYet") : <PlaceholderBar />}
        {state?.build && <small>.{state.build}</small>}
      </span>
      <span class="channel-card__updated fades-in" key={state ? "date" : "date-bar"}>
        {state ? updated(state, CD) : <PlaceholderBar />}
      </span>
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ChannelCard.displayName = "ChannelCard";
}

/** "Updated 2 days ago" */
const updated = ({ changedAt }: Channel, CD: CDGlobal) =>
  changedAt ? CD.format(t("land.updated"), { ago: when(changedAt, CD.lang) }) : "";
