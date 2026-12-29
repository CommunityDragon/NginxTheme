// The levels of a champion: what each gives, and the experience it takes.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Level } from "../state/files";
import { CardText } from "./CardText";

/** LevelTable's props */
export interface LevelTableProps {
  t: Translate;
  state: CardsState;
  levels: Level[];
}

/** the first level is where every champion starts */
export const LevelTable: FunctionComponent<LevelTableProps> = ({ t, state, levels }) => {
  if (levels.length < 2) {
    return null;
  }
  const written = (experience: number) => experience.toLocaleString(window.CD.lang);
  return (
    <section class="numbers-group">
      <h3>
        {t("levels")}
        <span class="num">{levels.length}</span>
      </h3>
      <table class="numbers-card level-table">
        <thead>
          <tr>
            <th scope="col">{t("level")}</th>
            <th scope="col">{t("gives")}</th>
            <th scope="col">{t("experience")}</th>
            <th scope="col">{t("inTotal")}</th>
          </tr>
        </thead>
        <tbody>
          {levels.slice(1).map((level, index) => (
            <tr key={level.level}>
              <th scope="row" class="num">
                {level.level}
              </th>
              <td>
                <CardText t={t} state={state} text={level} />
              </td>
              <td class="num">{written(level.experience - levels[index].experience)}</td>
              <td class="num">{written(level.experience)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  LevelTable.displayName = "LevelTable";
}
