// The row over the lists: which of them shows, its pictures, the patch, and the game mode where things differ by it.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import type { Translate } from "../../../lib/dict";
import { KINDS } from "../state/address";
import { locale } from "../state/files";
import type { NumbersState } from "../state/numbers";
import { zipsOf } from "../state/picture-zips";
import { ListChoices } from "./Choices";

/** TopBar's props */
export interface TopBarProps {
  t: Translate;
  state: NumbersState;
}

/** as high with or without a mode to choose */
export const TopBar: FunctionComponent<TopBarProps> = ({ t, state }) => (
  <KindBar
    kinds={KINDS.map((id) => ({ id, title: t(id) }))}
    shown={state.list.value.kind}
    onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) })}
  >
    <PictureMenu groups={zipsOf(t)} locale={locale} />
    <ListChoices t={t} state={state} />
  </KindBar>
);

if (import.meta.env.MODE === "development") {
  TopBar.displayName = "TopBar";
}
