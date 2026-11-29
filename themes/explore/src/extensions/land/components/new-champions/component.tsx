// "New  Ambessa  Mel": the champions that came with a patch of the main game
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Ch } from "../../state/digest";
import { GD } from "../../state/home-data";

export interface Props {
  /** the champions */
  champions: Ch[];
  /** the channel whose game data has their art */
  channel: string;
}

export const NewChampions: FunctionComponent<Props> = ({ champions, channel }) => (
  <span class="new-champions">
    <i>{t("land.newChamps")}</i>
    {champions.map((c) => (
      <span key={c[0]}>
        <img
          src={`/${MAIN}/${channel}/${GD}/${c[2].replace(/^\/lol-game-data\/assets\//i, "").toLowerCase()}`}
          alt=""
          loading="lazy"
        />
        {c[1]}
      </span>
    ))}
  </span>
);

if (import.meta.env.MODE === "development") NewChampions.displayName = "NewChampions";
