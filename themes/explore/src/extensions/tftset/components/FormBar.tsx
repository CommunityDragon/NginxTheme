// How the overview of champions shows: as tiles, in a table or a few side by side, and the stars that the numbers are
// for.
import type { FunctionComponent } from "preact";
import { ChoiceBar } from "../../../components/ChoiceBar";
import type { Translate } from "../../../lib/dict";
import { FORMS } from "../../../lib/number-pages";
import { mostStarsOfAll } from "../state/fourth-star";
import type { SetState } from "../state/tftset";
import { StarSwitch } from "./StarSwitch";

/** FormBar's props */
export interface FormBarProps {
  t: Translate;
  state: SetState;
}

/** it is there before the champions and does not move; how many stars there are is known with them */
export const FormBar: FunctionComponent<FormBarProps> = ({ t, state }) => {
  const { form } = state.table.value;
  const { length } = state.besideEachOther.value;
  const { value: champions } = state.champions;
  // how many the table has put side by side
  const count = length > 0 ? ` (${length})` : "";
  const names = { "": t("tiles"), table: t("table"), side: t("sideBySide") + count };
  return (
    <div class={champions.length > 0 ? "number-bar" : "number-bar is-early"}>
      <ChoiceBar
        label={t("form")}
        choices={FORMS.map((id) => ({ id, name: names[id] }))}
        picked={form}
        onPick={(id) => state.pickForm(FORMS.find((one) => one === id) ?? "")}
      />
      {form !== "" && <StarSwitch t={t} state={state} most={mostStarsOfAll(champions)} />}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FormBar.displayName = "FormBar";
}
