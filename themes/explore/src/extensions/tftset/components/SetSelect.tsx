// The set and the patch that show, beside the names of the lists: the way to all others.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { nameOfSet } from "../state/sets";
import type { SetState } from "../state/tftset";
import { PatchSelect } from "./PatchSelect";

/** SetSelect's props */
export interface SetSelectProps {
  t: Translate;
  choice: SetState["choice"];
}

/** as wide before the versions are known */
export const SetSelect: FunctionComponent<SetSelectProps> = ({ t, choice }) => {
  const shown = choice.shown.value;
  return (
    <div class="set-select">
      <FilterSelect
        label={t("sets")}
        choices={choice.sets.value.map(({ set }) => ({
          id: set,
          name: nameOfSet(set, t, choice.names.value),
        }))}
        picked={shown?.set ?? ""}
        onPick={choice.toSet}
        isAlwaysPicked
      />
      <PatchSelect t={t} choice={choice} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SetSelect.displayName = "SetSelect";
}
