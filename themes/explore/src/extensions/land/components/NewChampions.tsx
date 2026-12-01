// "New  Ambessa  Mel": the champions that came with a patch of the main game
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Champion } from "../state/digest";
import { GAME_DATA_DIR } from "../state/home-data";

/** NewChampions's props */
export interface NewChampionsProps {
  /** the champions */
  champions: Champion[];
  /** the channel whose game data has their art */
  channel: string;
}

/** the champions that came with a patch, their portraits from the channel's game data */
export const NewChampions: FunctionComponent<NewChampionsProps> = ({ champions, channel }) => (
  <span class="new-champions">
    <i>{t("land.newChamps")}</i>
    {champions.map((champion) => (
      <span key={champion.id}>
        <img
          src={`/${MAIN}/${channel}/${GAME_DATA_DIR}/${champion.portrait.replace(/^\/lol-game-data\/assets\//i, "").toLowerCase()}`}
          alt=""
          loading="lazy"
        />
        {champion.name}
      </span>
    ))}
  </span>
);

if (import.meta.env.MODE === "development") {
  NewChampions.displayName = "NewChampions";
}
