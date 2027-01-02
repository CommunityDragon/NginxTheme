// All champions or items with their numbers, in a table to sort or a few of them side by side.
import type { FunctionComponent } from "preact";
import { NumberForms } from "../../../components/NumberForms";
import type { SideRow } from "../../../components/NumberSides";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { NO_NUMBER } from "../../../lib/number-table";
import type { ChampionRow } from "../state/champion-table";
import { STARTS } from "../state/found";
import { basicItems, combineColumn } from "../state/item-table";
import { foundChampions, foundItems } from "../state/lists";
import type { NumbersState } from "../state/numbers";
import { atRank, has, highestRank } from "../state/work-out";
import { LevelField } from "./LevelField";
import { NothingFound } from "./NothingFound";

/** ChampionNumbers' and ItemNumbers' props */
export interface ListNumbersProps {
  t: Translate;
  state: NumbersState;
}

/** what both tables have in common */
const shared = ({ t, state }: ListNumbersProps, kind: keyof typeof STARTS) => ({
  words: {
    name: t("name"),
    sideBySide: t("sideBySide"),
    compare: (name: string) => t("putBeside", { name }),
    add: t("add"),
    best: t("best"),
  },
  start: STARTS[kind],
  picks: state.list.value.table,
  onPicks: state.pickInTable,
  onSides: () => state.pickForm("side"),
  linkTo: (key: string) => state.linkTo({ kind, key }, state.list.value),
  nothing: <NothingFound t={t} state={state} />,
});

/** without items */
export const ChampionNumbers: FunctionComponent<ListNumbersProps> = (props) => {
  const { t, state } = props;
  const { rows, ...columns } = state.championTable.value;
  const found = new Set(foundChampions(state).map(({ key }) => key));

  return (
    <NumberForms
      {...shared(props, "champions")}
      {...columns}
      things={rows}
      found={rows.filter(({ key }) => found.has(key))}
      tools={<LevelField t={t} state={state} level={state.listLevel.value} />}
      moreOf={(compared) => cooldownRows(t, state, compared)}
      onCompared={state.wantBeside}
    >
      <p class="about-text is-small">{t("tableAbout")}</p>
    </NumberForms>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionNumbers.displayName = "ChampionNumbers";
}

const SLOTS = ["Q", "W", "E", "R"];

/** how long each ability takes at the highest rank of the level; none of them is better than the others for that */
function cooldownRows(t: Translate, state: NumbersState, compared: ChampionRow[]): SideRow[] {
  const level = state.listLevel.value;
  const cooldownOf = (key: string, slot: string) => {
    const champion = state.beside.value.get(key);
    if (!champion) {
      return "";
    }
    const own = champion.abilities.find((one) => one.slot === slot && has(one.cooldown));
    return own?.cooldown
      ? t("seconds", { n: written(atRank(own.cooldown, highestRank(slot, own.ranks, level))) })
      : NO_NUMBER;
  };
  return SLOTS.map((slot) => ({
    id: slot,
    name: `${slot}: ${t("cooldown")}`,
    cells: compared.map(({ key }) => ({ value: cooldownOf(key, slot) })),
  }));
}

/** those of the shop that is picked */
export const ItemNumbers: FunctionComponent<ListNumbersProps> = (props) => {
  const { t, state } = props;
  const { rows, columns, rareColumns } = state.itemTable.value;
  const found = new Set(foundItems(state));
  const basic = [...basicItems(rows.map(({ item }) => item)).values()].map(({ name }) => name);

  return (
    <NumberForms
      {...shared(props, "items")}
      columns={columns}
      rareColumns={[combineColumn(t), ...rareColumns]}
      things={rows}
      found={rows.filter(({ item }) => found.has(item))}
    >
      {basic.length > 0 && (
        <p class="about-text is-small">{t("worthAbout", { items: nameList(basic) })}</p>
      )}
    </NumberForms>
  );
};

if (import.meta.env.MODE === "development") {
  ItemNumbers.displayName = "ItemNumbers";
}
