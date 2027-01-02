// The row over the lists: which of them shows, what narrows it down, how it shows, and its pictures.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { ListForms } from "../../../components/ListForms";
import { PictureMenu } from "../../../components/PictureMenu";
import type { Translate } from "../../../lib/dict";
import { FORMS } from "../../../lib/number-pages";
import { hasTable, KINDS } from "../state/address";
import { locale } from "../state/files";
import type { NumbersState } from "../state/numbers";
import { zipsOf } from "../state/picture-zips";
import { FilterBar } from "./FilterBar";

/** TopBar's props */
export interface TopBarProps {
  t: Translate;
  state: NumbersState;
}

/** it is there before the list and does not move; a comparison has those that were picked for it */
export const TopBar: FunctionComponent<TopBarProps> = ({ t, state }) => {
  const { kind, table } = state.list.value;
  return (
    <KindBar
      kinds={KINDS.map((id) => ({ id, title: t(id) }))}
      shown={kind}
      onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) })}
    >
      {state.form.value !== "side" && <FilterBar t={t} state={state} />}
      {hasTable(kind) && (
        <ListForms
          label={t("form")}
          choices={formsOf(t, state)}
          picked={table.form}
          onPick={(id) => state.pickForm(FORMS.find((form) => form === id) ?? "")}
        />
      )}
      <PictureMenu groups={zipsOf(t)} locale={locale} />
    </KindBar>
  );
};

if (import.meta.env.MODE === "development") {
  TopBar.displayName = "TopBar";
}

/** with how many the table has put side by side */
function formsOf(t: Translate, state: NumbersState) {
  const { length } = state.besideEachOther.value;
  const names = {
    "": t("tiles"),
    table: t("table"),
    side: t("sideBySide") + (length > 0 ? ` (${length})` : ""),
  };
  return FORMS.map((id) => ({ id, name: names[id] }));
}
