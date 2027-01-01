// How the overview of champions or items shows: as tiles, in a table or a few side by side, and the level that the
// champions' numbers are for.
import type { FunctionComponent } from "preact";
import { ChoiceBar } from "../../../components/ChoiceBar";
import type { Translate } from "../../../lib/dict";
import { FORMS } from "../../../lib/number-pages";
import type { NumbersState } from "../state/numbers";
import { LevelField } from "./LevelField";

/** FormBar's props */
export interface FormBarProps {
  t: Translate;
  state: NumbersState;
}

/** it is there before the list and does not move */
export const FormBar: FunctionComponent<FormBarProps> = ({ t, state }) => {
  const { kind, table } = state.list.value;
  const { length } = state.besideEachOther.value;
  // how many the table has put side by side
  const count = length > 0 ? ` (${length})` : "";
  const names = { "": t("tiles"), table: t("table"), side: t("sideBySide") + count };
  return (
    <div class="number-bar">
      <ChoiceBar
        label={t("form")}
        choices={FORMS.map((id) => ({ id, name: names[id] }))}
        picked={table.form}
        onPick={(id) => state.pickForm(FORMS.find((form) => form === id) ?? "")}
      />
      {kind === "champions" && table.form !== "" && (
        <LevelField t={t} state={state} level={state.listLevel.value} />
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FormBar.displayName = "FormBar";
}
