// All items of the set: what the components make, and then each kind.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import { inOrder, wordFor } from "../../../lib/words";
import { STATS, statOf } from "../state/amounts";
import type { Item } from "../state/files";
import { byItemKind, isFound } from "../state/lists";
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

const statsIn = ({ stats }: Item) => Object.keys(stats).map(statOf);

/** the chips are for what an item of the set gives */
export const ItemsOverview: FunctionComponent<ItemsOverviewProps> = ({ t, state }) => {
  const { only, items } = state;
  const isShown = (item: Item) =>
    isFound(state, item) && (only.value === "" || statsIn(item).includes(only.value));
  const stats = inOrder(STATS, items.value.flatMap(statsIn));
  const groups = byItemKind(items.value.filter(isShown), state.words.value);

  return (
    <>
      <FilterChips
        chips={stats.map((id) => ({ id, name: wordFor(t, "stat", id) }))}
        picked={only.value}
        onPick={(id) => {
          only.value = id;
        }}
      />
      <RecipeTable t={t} state={state} isShown={isShown} />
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
