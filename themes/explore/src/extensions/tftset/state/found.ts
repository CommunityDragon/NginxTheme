// What the text and the filter leave of the list that shows, in the order in which it stands there: the sheet of one
// thing leads to the next by it.
import { computed, type ReadonlySignal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import type { TablePicks } from "../../../lib/number-pages";
import { orderIn, sortedBy, telling } from "../../../lib/number-table";
import type { ListKind } from "./address";
import { championColumns, championRows } from "./champion-table";
import type { Champion } from "./files";
import { mostStarsOfAll, withFourStars } from "./fourth-star";
import { type Group, groupsIn, isFound, type Narrowed, pictureOf, type SetThing } from "./lists";

/** a thing with the list that it is of */
export interface Found {
  kind: ListKind;
  thing: SetThing;
}

/** the column that the table of champions is sorted by at first */
export const START = "cost";

interface Shown extends Narrowed {
  version: string;
  textLang: string | undefined;
  stars: ReadonlySignal<number>;
  table: ReadonlySignal<TablePicks>;
  /** the champions that are picked to stand side by side */
  besideEachOther: ReadonlySignal<Champion[]>;
}

/** `numbers` is the table of all champions, worked out once it shows */
export function createFound(state: Shown, t: Translate) {
  const { version, textLang: lang } = state;

  const numbers = computed(() => {
    const champions = state.champions.value;
    const stars = Math.min(state.stars.value, mostStarsOfAll(champions));
    const rows = championRows(
      champions.map((champion) => withFourStars(champion, stars)),
      { stars, lang, pictureOf: (icon, side) => pictureOf(version, icon, side) },
    );
    return { rows, ...telling(championColumns(rows, t), rows) };
  });
  const foundRows = computed(() => {
    const isLeft = (key: string) => {
      const champion = state.byKey.champions.value.get(key);
      return champion !== undefined && isFound(state, champion);
    };
    return numbers.value.rows.filter(({ key }) => isLeft(key));
  });

  /** a comparison shows those that were picked for it, and the first of the table before that */
  function championsInTable(): Champion[] {
    const { form, sort } = state.table.value;
    const beside = state.besideEachOther.value;
    if (form === "side" && beside.length > 0) {
      return beside;
    }
    const { columns } = numbers.value;
    return sortedBy(columns, foundRows.value, orderIn(columns, sort, START)).flatMap(
      ({ key }) => state.byKey.champions.value.get(key) ?? [],
    );
  }

  const found = computed((): Found[] => {
    const kind = state.list.value;
    if (kind === "shop") {
      return [];
    }
    const isTable = kind === "champions" && state.table.value.form !== "";
    const groups: Group<SetThing>[] = groupsIn[kind](state);
    const things = isTable ? championsInTable() : groups.flatMap((group) => group.things);
    return things.map((thing) => ({ kind, thing }));
  });

  return { numbers, foundRows, found };
}
