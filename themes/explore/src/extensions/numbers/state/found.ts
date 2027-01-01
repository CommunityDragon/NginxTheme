// What the filters leave of the list that shows, in its order: as the tiles have it, or the table.
import { computed } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { MOST_BESIDE } from "../../../lib/number-pages";
import {
  comparedIn,
  type NumberColumn,
  orderIn,
  sortedBy,
  type TableThing,
  telling,
} from "../../../lib/number-table";
import type { Kind } from "./address";
import { championColumns, championRows } from "./champion-table";
import { type ListedAugment, type ListedItem, type Rune, textLang } from "./files";
import { type Group, rarities, shelves, trees } from "./groups";
import { itemColumns, itemRows } from "./item-table";
import { foundChampions, foundItems, foundUnits, isFound, listed, pictureOf } from "./lists";
import type { PickedState } from "./picked";

/** one of them, as the sheet over the list asks for it (lib/thing-steps) */
export interface Found {
  kind: Kind;
  thing: { id: string; name: string };
}

/** the order that each table starts with */
export const STARTS = { champions: "name", items: "price" } as const;

/** both tables and the headings are worked out only while something shows them */
export function createFound(state: PickedState, t: Translate) {
  const championTable = computed(() => {
    const { champions, championStats, listLevel } = state;
    const rows = championRows(champions.value, championStats.value, listLevel.value);
    return { rows, ...telling(championColumns(rows, t), rows) };
  });
  const itemTable = computed(() => {
    const rows = itemRows(listed(state).items, {
      lang: textLang,
      pictureOf: (icon) => pictureOf(state.patch, icon),
    });
    return { rows, ...telling(itemColumns(rows, t), rows) };
  });

  /** how the list shows; a patch without the champions' numbers has only the tiles */
  const form = computed(() => {
    const { kind, table } = state.list.value;
    return kind === "champions" && state.championStats.value.size === 0 ? "" : table.form;
  });

  /** the things under their headings, of a kind that has any */
  const groups = computed((): Group<ListedItem | Rune | ListedAugment>[] => {
    const { kind } = state.list.value;
    const words = state.words.value;
    const fits = (thing: Rune | ListedAugment) => isFound(state, thing);
    switch (kind) {
      case "items":
        return shelves(foundItems(state));
      case "runes":
        return trees(listed(state).runes.filter(fits), words);
      case "augments":
        return rarities(listed(state).augments.filter(fits), words);
      default:
        return [];
    }
  });

  /** those of a table in its order, or those that stand side by side */
  function inTable<Thing extends TableThing>(
    { rows, columns }: { rows: Thing[]; columns: NumberColumn<Thing>[] },
    keys: string[],
    start: string,
  ) {
    const { sort, compare } = state.list.value.table;
    const compared = form.value === "side" ? comparedIn(rows, compare, MOST_BESIDE) : [];
    if (compared.length > 0) {
      return compared;
    }
    const left = new Set(keys);
    return sortedBy(
      columns,
      rows.filter(({ key }) => left.has(key)),
      orderIn(columns, sort, start),
    );
  }

  const found = computed((): Found[] => {
    const { kind } = state.list.value;
    const isTable = form.value !== "";
    const inList = (things: { key: string; name: string }[]) =>
      things.map(({ key, name }) => ({ kind, thing: { id: key, name } }));

    if (kind === "champions") {
      const all = foundChampions(state);
      const keys = () => all.map(({ key }) => key);
      return inList(isTable ? inTable(championTable.value, keys(), STARTS[kind]) : all);
    }
    if (kind === "units") {
      return foundUnits(state).map((unit) => ({ kind, thing: unit }));
    }
    if (kind === "items" && isTable) {
      const keys = foundItems(state).map(({ id }) => String(id));
      return inList(inTable(itemTable.value, keys, STARTS[kind]));
    }
    const things = groups.value.flatMap(({ rows }) => rows.flat());
    return inList(things.map(({ id, name }) => ({ key: String(id), name })));
  });

  return {
    championTable,
    itemTable,
    form,
    groups,
    found,
    /** the list is there */
    isListed: computed(() => state.listStatus.value === "done"),
  };
}
