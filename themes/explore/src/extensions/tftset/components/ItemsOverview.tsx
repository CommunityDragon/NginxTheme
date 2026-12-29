// All items of the set: what the components make, and then each kind.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import type { Item } from "../state/files";
import { byItemKind, isFound } from "../state/lists";
import type { SetState } from "../state/tftset";
import { RecipeTable } from "./RecipeTable";
import { TileGroup } from "./TileGroup";

/** ItemsOverview's props */
export interface ItemsOverviewProps {
  t: Translate;
  state: SetState;
}

const STATS = [
  "attackDamage",
  "abilityPower",
  "attackSpeed",
  "critChance",
  "health",
  "armor",
  "magicResist",
  "manaRegen",
  "omnivamp",
  "damageAmp",
  "durability",
];

/** the chips are for what an item gives */
export const ItemsOverview: FunctionComponent<ItemsOverviewProps> = ({ t, state }) => {
  const { only, items } = state;
  const isShown = (item: Item) =>
    isFound(state, item) && (only.value === "" || item.stats[only.value] !== undefined);
  const groups = byItemKind(items.value.filter(isShown));
  return (
    <>
      <FilterChips
        chips={STATS.map((id) => ({ id, name: t(`stat_${id}`) }))}
        picked={only.value}
        onPick={(id) => {
          only.value = id;
        }}
      />
      <RecipeTable t={t} state={state} isShown={isShown} />
      {groups.length === 0 && <p class="numbers-none">{t("noMatch")}</p>}
      {groups.map(({ id, things }) => (
        <TileGroup
          key={id}
          t={t}
          state={state}
          title={t(`kind_${id}`)}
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
