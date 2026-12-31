// All champions or items with their numbers, in a table to sort or a few of them side by side.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { NumberForms } from "../../../components/NumberForms";
import type { SideRow } from "../../../components/NumberSides";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { NO_NUMBER, telling } from "../../../lib/number-table";
import type { Kind } from "../state/address";
import { type ChampionRow, championColumns, championRows } from "../state/champion-table";
import { textLang } from "../state/files";
import { basicItems, combineColumn, itemColumns, itemRows } from "../state/item-table";
import { foundChampions, foundItems, listed, pictureOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";
import { atRank, has, highestRank } from "../state/work-out";
import { NothingFound } from "./NothingFound";

/** ChampionNumbers' and ItemNumbers' props */
export interface ListNumbersProps {
  t: Translate;
  state: NumbersState;
  /** what narrows the list down */
  filters: ComponentChildren;
}

/** what both tables have in common */
const shared = ({ t, state, filters }: ListNumbersProps, kind: Kind) => ({
  words: {
    name: t("name"),
    sideBySide: t("sideBySide"),
    compare: (name: string) => t("putBeside", { name }),
    add: t("add"),
    best: t("best"),
  },
  picks: state.picks.value.table,
  onPicks: state.pickInTable,
  onSides: () => state.pickForm("side"),
  linkTo: (key: string) => state.linkTo({ kind, key }),
  filters,
  nothing: <NothingFound t={t} state={state} />,
});

/** at the level of the bar over it, without items */
export const ChampionNumbers: FunctionComponent<ListNumbersProps> = (props) => {
  const { t, state } = props;
  const { level } = state.build.value;
  const { value: champions } = state.champions;
  const { value: stats } = state.championStats;
  const rows = useMemo(() => championRows(champions, stats, level), [champions, stats, level]);
  const columns = useMemo(() => telling(championColumns(rows, t), rows), [rows, t]);
  const found = new Set(foundChampions(state).map(({ key }) => key));

  return (
    <NumberForms
      {...shared(props, "champions")}
      {...columns}
      things={rows}
      found={rows.filter(({ key }) => found.has(key))}
      start="name"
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
  const { level } = state.build.value;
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
  const { patch, items: all, listMode } = state;
  const { items } = useMemo(() => listed(state), [all.value, listMode.value]);
  const rows = useMemo(
    () => itemRows(items, { lang: textLang, pictureOf: (icon) => pictureOf(patch, icon) }),
    [items, patch],
  );
  const { columns, rareColumns } = useMemo(() => telling(itemColumns(rows, t), rows), [rows, t]);

  const found = new Set(foundItems(state));
  const basic = [...basicItems(items).values()].map(({ name }) => name);

  return (
    <NumberForms
      {...shared(props, "items")}
      columns={columns}
      rareColumns={[combineColumn(t), ...rareColumns]}
      things={rows}
      found={rows.filter(({ item }) => found.has(item))}
      start="price"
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
