// The levels of a legend or a boom: its picture with one, two and three stars, one of which the page shows.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { ListedCollectible } from "../../../lib/tft-collection";
import { pictureOf } from "../../../lib/version-pictures";
import type { CollectionState } from "../state/collection";

/** Levels' props */
export interface LevelsProps {
  t: Translate;
  state: CollectionState;
  levels: ListedCollectible[];
}

/** nothing for what has only one */
export const Levels: FunctionComponent<LevelsProps> = ({ t, state, levels }) => {
  if (levels.length < 2) {
    return null;
  }
  const picked = state.level.value;
  return (
    <div class="look-levels" role="group" aria-label={t("stars")}>
      {levels.map((level) => {
        const { key, stars, picture } = level;
        return (
          <button
            key={key}
            type="button"
            class="look-level"
            aria-pressed={level === picked}
            aria-label={`${t("stars")}: ${stars}`}
            onClick={() => state.pickLevel(level)}
          >
            <img src={pictureOf(state.version, picture, 160)} alt="" />
            <span aria-hidden>{"★".repeat(stars ?? 0)}</span>
          </button>
        );
      })}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Levels.displayName = "Levels";
}
