// All champions of the set with their numbers, in a table to sort or a few of them side by side.
import type { FunctionComponent } from "preact";
import { NumberForms } from "../../../components/NumberForms";
import type { Translate } from "../../../lib/dict";
import { telling } from "../../../lib/number-table";
import { championColumns, championRows } from "../state/champion-table";
import { isFound, pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { NothingFound } from "./NothingFound";

/** ChampionNumbers' props */
export interface ChampionNumbersProps {
  t: Translate;
  state: SetState;
}

/** with the stars of the bar over it; the cheapest first, like the tiles */
export const ChampionNumbers: FunctionComponent<ChampionNumbersProps> = ({ t, state }) => {
  const champions = state.champions.value;
  const rows = championRows(champions, {
    stars: state.stars.value,
    lang: state.textLang,
    pictureOf: (icon) => pictureOf(state.version, icon),
  });
  const found = new Set(
    champions.filter((champion) => isFound(state, champion)).map(({ key }) => key),
  );
  return (
    <NumberForms
      words={{
        name: t("name"),
        sideBySide: t("sideBySide"),
        compare: (name) => t("putBeside", { name }),
        add: t("add"),
        best: t("best"),
      }}
      columns={telling(championColumns(rows, t), rows)}
      things={rows}
      found={rows.filter(({ key }) => found.has(key))}
      start="cost"
      picks={state.table.value}
      onPicks={state.pickInTable}
      onSides={() => state.pickForm("side")}
      linkTo={state.linkToChampion}
      nothing={<NothingFound t={t} state={state} />}
    >
      <p class="about-text is-small">{t("tableAbout")}</p>
    </NumberForms>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionNumbers.displayName = "ChampionNumbers";
}
