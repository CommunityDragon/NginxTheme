// A text of the set in the game's colours. A number that goes by a champion's stars is a list with one
// for each, of which the picked one stands out.
import type { FunctionComponent } from "preact";
import { GameText, Words } from "../../../components/GameText";
import { RankList } from "../../../components/RankList";
import type { Translate } from "../../../lib/dict";
import { textOf } from "../../../lib/game-text";
import { MOST_STARS } from "../state/address";
import { textLang } from "../state/files";

/** SetText's props */
export interface SetTextProps {
  t: Translate;
  markup: string;
  /** of the champion it is about */
  stars?: number;
}

/** the text as one block */
export const SetText: FunctionComponent<SetTextProps> = ({ t, markup, stars }) => {
  const ranks = stars ? MOST_STARS : undefined;
  return (
    <GameText
      markup={markup}
      lang={textLang}
      number={({ children }) => (
        <RankList text={textOf(children)} ranks={ranks} rank={stars} isNumber />
      )}
      words={(text) => (
        <Words text={text} onlyInGame={t("onlyInGame")}>
          {(part) => part}
        </Words>
      )}
    />
  );
};

if (import.meta.env.MODE === "development") {
  SetText.displayName = "SetText";
}
