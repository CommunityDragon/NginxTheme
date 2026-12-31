// All champions of the set with their numbers, in a table to sort or a few of them side by side.
import type { FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { NumberForms } from "../../../components/NumberForms";
import type { Translate } from "../../../lib/dict";
import { telling } from "../../../lib/number-table";
import type { Side } from "../../../lib/small-picture";
import { MOST_STARS } from "../state/address";
import { championColumns, championRows } from "../state/champion-table";
import { mostStarsOfAll, withFourStars } from "../state/fourth-star";
import { isFound, pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { FourthStar } from "./FourthStar";
import { NothingFound } from "./NothingFound";

/** ChampionNumbers' props */
export interface ChampionNumbersProps {
  t: Translate;
  state: SetState;
}

/** with the stars of the bar over it; the cheapest first, like the tiles */
export const ChampionNumbers: FunctionComponent<ChampionNumbersProps> = ({ t, state }) => {
  const { value: champions } = state.champions;
  const most = mostStarsOfAll(champions);
  const stars = Math.min(state.stars.value, most);
  const { version, textLang: lang } = state;
  const rows = useMemo(() => {
    const picture = (icon: string, side: Side) => pictureOf(version, icon, side);
    const withAll = champions.map((champion) => withFourStars(champion, stars));
    return championRows(withAll, { stars, lang, pictureOf: picture });
  }, [champions, stars, lang, version]);
  const columns = useMemo(() => telling(championColumns(rows, t), rows), [rows, t]);

  const found = new Set(
    champions.filter((champion) => isFound(state, champion)).map(({ key }) => key),
  );
  return (
    <>
      {most > MOST_STARS && <FourthStar t={t} state={state} champions={champions} />}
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
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionNumbers.displayName = "ChampionNumbers";
}
