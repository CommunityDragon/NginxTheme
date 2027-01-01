// The patch that shows, and the way to the others of its set.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions";
import type { SetState } from "../state/tftset";

/** PatchSelect's props */
export interface PatchSelectProps {
  t: Translate;
  choice: SetState["choice"];
}

/** as wide before the versions are known */
export const PatchSelect: FunctionComponent<PatchSelectProps> = ({ t, choice }) => (
  <div class="view-version">
    <FilterSelect
      label={t("patches")}
      choices={(choice.shown.value?.versions ?? []).map((id) => ({ id, name: patchName(id, t) }))}
      picked={choice.versionInUse.value}
      onPick={choice.toVersion}
      isAlwaysPicked
    />
  </div>
);

if (import.meta.env.MODE === "development") {
  PatchSelect.displayName = "PatchSelect";
}

/** "Patch 12.4" of lol/12.4 */
function patchName(version: string, t: Translate) {
  const [, patch] = version.split("/");
  return patch === TEST_SERVER ? "PBE" : t("patch", { patch });
}
