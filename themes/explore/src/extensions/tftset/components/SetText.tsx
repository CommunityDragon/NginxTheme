// A text of the set in the game's colours. A number that goes by a champion's stars is a list with one
// for each, of which the picked one stands out.
import type { FunctionComponent } from "preact";
import { GameText } from "../../../components/GameText";
import { RankList } from "../../../components/RankList";
import type { Translate } from "../../../lib/dict";
import { textOf } from "../../../lib/game-text";
import { MOST_STARS } from "../state/address";
import type { SetState } from "../state/tftset";

/** SetText's props */
export interface SetTextProps {
  t: Translate;
  state: SetState;
  markup: string;
  /** of the champion it is about */
  stars?: number;
  /** how many it can have */
  most?: number;
}

/** the text as one block */
export const SetText: FunctionComponent<SetTextProps> = (props) => {
  const { t, state, markup, stars, most = MOST_STARS } = props;
  const ranks = stars ? most : undefined;
  return (
    <GameText
      markup={markup}
      lang={state.textLang}
      number={({ children }) => (
        <RankList text={textOf(children)} ranks={ranks} rank={stars} isNumber />
      )}
      words={(text) => text}
      onlyInGame={t("onlyInGame")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  SetText.displayName = "SetText";
}
