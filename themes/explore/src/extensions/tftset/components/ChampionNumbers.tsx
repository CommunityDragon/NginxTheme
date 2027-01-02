// All champions of the set with their numbers, in a table to sort or a few of them side by side.
import type { FunctionComponent } from "preact";
import { NumberForms } from "../../../components/NumberForms";
import type { Translate } from "../../../lib/dict";
import { MOST_STARS } from "../state/address";
import { START } from "../state/found";
import { mostStarsOfAll } from "../state/fourth-star";
import type { SetState } from "../state/tftset";
import { FourthStar } from "./FourthStar";
import { NothingFound } from "./NothingFound";
import { StarSwitch } from "./StarSwitch";

/** ChampionNumbers' props */
export interface ChampionNumbersProps {
  t: Translate;
  state: SetState;
}

/** the cheapest first, like the tiles */
export const ChampionNumbers: FunctionComponent<ChampionNumbersProps> = ({ t, state }) => {
  const { value: champions } = state.champions;
  const { rows, columns, rareColumns } = state.numbers.value;
  return (
    <>
      {mostStarsOfAll(champions) > MOST_STARS && (
        <FourthStar t={t} state={state} champions={champions} />
      )}
      <NumberForms
        words={{
          name: t("name"),
          sideBySide: t("sideBySide"),
          compare: (name) => t("putBeside", { name }),
          add: t("add"),
          best: t("best"),
        }}
        columns={columns}
        rareColumns={rareColumns}
        things={rows}
        found={state.foundRows.value}
        start={START}
        picks={state.table.value}
        onPicks={state.pickInTable}
        onSides={() => state.pickForm("side")}
        linkTo={state.linkToChampion}
        tools={<StarSwitch t={t} state={state} most={mostStarsOfAll(champions)} />}
        nothing={<NothingFound t={t} state={state} />}
      >
        <p class="about-text is-small">{t("tableAbout")}</p>
      </NumberForms>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionNumbers.displayName = "ChampionNumbers";
}
