// The set and the patch that show, beside the names of the lists: the way to all others.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions";
import { nameOfSet } from "../state/sets";
import type { SetState } from "../state/tftset";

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
      <FilterSelect
        label={t("patches")}
        choices={(shown?.versions ?? []).map((id) => ({ id, name: patchName(id, t) }))}
        picked={choice.versionInUse.value}
        onPick={choice.toVersion}
        isAlwaysPicked
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SetSelect.displayName = "SetSelect";
}

/** "Patch 12.4" of lol/12.4 */
function patchName(version: string, t: Translate) {
  const [, patch] = version.split("/");
  return patch === TEST_SERVER ? "PBE" : t("patch", { patch });
}
