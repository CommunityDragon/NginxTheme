// Another game's root, right: its live card (and pbe's), the visitor's own files and, beside a
// tall column of versions, the popular files
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { build, type Export, type Game, liveDir } from "../../state/game";
import { ChannelCard } from "../channel-card";
import { ChannelCardValues } from "../channel-card-values";
import { ChannelCardValuesPlaceholder } from "../channel-card-values-placeholder";
import { PopularSection } from "../popular-section";
import { YourFiles } from "../your-files";

export interface Props {
  /** the game's root data; missing before a first fetch: placeholders */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
  /** a short column of versions: the popular files go under it instead */
  few: boolean;
}

export const GameSidebar: FunctionComponent<Props> = ({ data: x, game: gm, CD, few }) => {
  const card = (c: "latest" | "pbe", e: Export | undefined, ts?: number) => {
    const [v, b] = build(e, (c === "latest" && x && liveDir(x, e)?.[0]) || "");
    return (
      <ChannelCard game={gm} channel={c}>
        {x ? (
          <ChannelCardValues
            CD={CD}
            version={v}
            build={b}
            updated={ts}
            none={x.p.length ? "…" : t("land.notYet")}
          />
        ) : (
          <ChannelCardValuesPlaceholder />
        )}
      </ChannelCard>
    );
  };
  // before a first fetch: its pbe card too where it has art for one (card-pbe.webp)
  const hasPbe = (x ? !!(x.pt || x.pe) : true) && !!GAMES[gm].cards.pbe;
  return (
    <aside class="homegrid__side side">
      <h2>{t("home.channels")}</h2>
      <div class="channel-cards">
        {card("latest", x?.e, x?.lt)}
        {hasPbe && card("pbe", x?.pe, x?.pt)}
      </div>
      {!hasPbe && <p class="last-check">{t("land.liveOnly")}</p>}
      <YourFiles CD={CD} />
      {!few && <PopularSection data={x} game={gm} CD={CD} class="homegrid__section" />}
    </aside>
  );
};

if (import.meta.env.MODE === "development") GameSidebar.displayName = "GameSidebar";
