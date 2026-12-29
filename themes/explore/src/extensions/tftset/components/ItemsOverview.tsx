// All items of the set: what the components make, and then each kind.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import { statOf } from "../state/amounts";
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
  "dodgeChance",
  "health",
  "armor",
  "magicResist",
  "mana",
  "manaRegen",
  "omnivamp",
  "damageAmp",
  "durability",
];

const gives = (item: Item, stat: string) =>
  Object.keys(item.stats).some((id) => statOf(id) === stat);

/** the chips are for what an item of the set gives */
export const ItemsOverview: FunctionComponent<ItemsOverviewProps> = ({ t, state }) => {
  const { only, items } = state;
  const isShown = (item: Item) =>
    isFound(state, item) && (only.value === "" || gives(item, only.value));
  const stats = STATS.filter((id) => items.value.some((item) => gives(item, id)));
  const groups = byItemKind(items.value.filter(isShown));

  return (
    <>
      <FilterChips
        chips={stats.map((id) => ({ id, name: t(`stat_${id}`) }))}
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
