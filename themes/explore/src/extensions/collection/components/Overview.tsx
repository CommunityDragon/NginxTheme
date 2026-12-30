// All things of a list that the filters leave, the newest first and under their headings.
import type { FunctionComponent } from "preact";
import { Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import type { CollectionState } from "../state/collection";
import { langOf } from "../state/library";
import { layoutOf } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: CollectionState;
}

/** more than a page has room for */
const BLANKS = 60;

/** the groups are not known before the list is there: the heading is empty until then */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind: list } = state.picks.value;
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => [
        { id: "", kind: list, things: Array.from({ length: BLANKS }, () => undefined) },
      ]}
      layoutOf={(kind) => layoutOf(t, state, kind)}
      nameOf={(shelf) => <Title t={t} state={state} id={shelf.id} />}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** a group has the game's name */
function Title({ t, state, id }: OverviewProps & { id: string }) {
  const name = state.groups.value.find((group) => group.id === id)?.name;
  if (name) {
    return <span lang={langOf(state, name)}>{name}</span>;
  }
  return <>{id && t(id)}</>;
}
