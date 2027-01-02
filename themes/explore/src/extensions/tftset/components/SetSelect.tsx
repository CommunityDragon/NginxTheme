// The set that shows, before what narrows its lists down: the way to all others.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { useNarrow } from "../../../lib/narrow";
import { nameOfSet, titleOfSet } from "../state/sets";
import type { SetState } from "../state/tftset";

/** SetSelect's props */
export interface SetSelectProps {
  t: Translate;
  choice: SetState["choice"];
}

/** as wide before the versions are known; a phone has room for its number only, and its name in the open list */
export const SetSelect: FunctionComponent<SetSelectProps> = ({ t, choice }) => {
  const isNarrow = useNarrow();
  const names = choice.names.value;
  return (
    <div class="set-select">
      <FilterSelect
        label={t("sets")}
        choices={choice.sets.value.map(({ set }) =>
          isNarrow
            ? { id: set, name: t("set", { n: set }), about: titleOfSet(set, t, names) }
            : { id: set, name: nameOfSet(set, t, names) },
        )}
        picked={choice.shown.value?.set ?? ""}
        onPick={choice.toSet}
        isAlwaysPicked
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SetSelect.displayName = "SetSelect";
}
