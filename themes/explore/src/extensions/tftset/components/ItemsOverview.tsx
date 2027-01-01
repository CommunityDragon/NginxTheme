// All items of the set: what the components make, and then each kind.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { groupsIn, isItemLeft } from "../state/lists";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { NothingFound } from "./NothingFound";
import { RecipeTable } from "./RecipeTable";
import { TileGroup } from "./TileGroup";

/** ItemsOverview's props */
export interface ItemsOverviewProps {
  t: Translate;
  state: SetState;
}

/** the table of what two components make stays whole */
export const ItemsOverview: FunctionComponent<ItemsOverviewProps> = ({ t, state }) => {
  const groups = groupsIn.items(state);
  return (
    <>
      <RecipeTable t={t} state={state} isShown={(item) => isItemLeft(state, item)} />
      {groups.length === 0 && <NothingFound t={t} state={state} />}
      {groups.map(({ id, things }) => (
        <TileGroup
          key={id}
          t={t}
          state={state}
          title={nameOf(t, state, "kind", id)}
          kind="items"
          things={things}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ItemsOverview.displayName = "ItemsOverview";
}
