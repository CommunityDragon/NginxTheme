// All champions of the set with their numbers, in a table to sort or a few of them side by side.
import type { FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { NumberForms } from "../../../components/NumberForms";
import type { Translate } from "../../../lib/dict";
import { telling } from "../../../lib/number-table";
import type { Side } from "../../../lib/small-picture";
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
  const { value: champions } = state.champions;
  const { value: stars } = state.stars;
  const { version, textLang: lang } = state;
  const rows = useMemo(() => {
    const picture = (icon: string, side: Side) => pictureOf(version, icon, side);
    return championRows(champions, { stars, lang, pictureOf: picture });
  }, [champions, stars, lang, version]);
  const columns = useMemo(() => telling(championColumns(rows, t), rows), [rows, t]);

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
      {...columns}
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
