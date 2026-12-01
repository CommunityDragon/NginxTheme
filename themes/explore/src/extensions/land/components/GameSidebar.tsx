// Another game's root, right: its live card (and pbe's), the visitor's own files and, beside a
// tall column of versions, the popular files
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { build, type Export, type Game, liveDir } from "../state/game";
import { ChannelCard } from "./ChannelCard";
import { ChannelCardValues } from "./ChannelCardValues";
import { ChannelCardValuesPlaceholder } from "./ChannelCardValuesPlaceholder";
import { PopularSection } from "./PopularSection";
import { YourFiles } from "./YourFiles";

/** GameSidebar's props */
export interface GameSidebarProps {
  /** the game's root data; missing before a first fetch: placeholders */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
  /** a short column of versions: the popular files go under it instead */
  few: boolean;
}

/** another game's root, right: the live (and pbe) card, your files and the popular files */
export const GameSidebar: FunctionComponent<GameSidebarProps> = ({ data, game, CD, few }) => {
  const card = (channel: "latest" | "pbe", exported: Export | undefined, updatedAt?: number) => {
    const [version, buildName] = build(
      exported,
      (channel === "latest" && data && liveDir(data, exported)?.[0]) || "",
    );
    return (
      <ChannelCard game={game} channel={channel}>
        {data ? (
          <ChannelCardValues
            CD={CD}
            version={version}
            build={buildName}
            updated={updatedAt}
            none={data.p.length ? "…" : t("land.notYet")}
          />
        ) : (
          <ChannelCardValuesPlaceholder />
        )}
      </ChannelCard>
    );
  };
  const hasPbe = hasPbeCard(data, game);

  return (
    <aside class="homegrid__side side">
      <h2>{t("home.channels")}</h2>
      <div class="channel-cards">
        {card("latest", data?.e, data?.lt)}
        {hasPbe && card("pbe", data?.pe, data?.pt)}
      </div>
      {!hasPbe && <p class="last-check">{t("land.liveOnly")}</p>}
      <YourFiles CD={CD} />
      {!few && <PopularSection data={data} game={game} CD={CD} class="homegrid__section" />}
    </aside>
  );
};

if (import.meta.env.MODE === "development") {
  GameSidebar.displayName = "GameSidebar";
}

/** a pbe card where the game has art for one (card-pbe.webp), once its pbe/ is known (fetchGame
 *  stores no 0 or NaN dates), and before a first fetch */
function hasPbeCard(data: Game | undefined, game: string) {
  if (GAMES[game].cards.pbe === undefined) {
    return false;
  }
  if (!data) {
    return true;
  }
  return data.pt !== undefined || data.pe !== undefined;
}
