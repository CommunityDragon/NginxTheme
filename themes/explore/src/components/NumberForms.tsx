// A list of things with their numbers, in a table to sort or a few of them side by side, and what the address says
// about it (lib/number-pages.ts). A view gives it the things and the numbers they have.
import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { t } from "../api";
import { useNarrow } from "../lib/narrow";
import { MOST_BESIDE, type TablePicks, toggled } from "../lib/number-pages";
import {
  comparedIn,
  isDifferentIn,
  type NumberColumn,
  orderIn,
  sortedBy,
  sortOf,
  type TableThing,
} from "../lib/number-table";
import { tableText } from "../lib/table-text";
import { CopyButton } from "./CopyButton";
import { NumberPicks } from "./NumberPicks";
import { NumberSides, type SideRow, type SideWords } from "./NumberSides";
import { NumberTable, type TableWords } from "./NumberTable";

/** NumberForms' props */
export interface NumberFormsProps<Thing extends TableThing> {
  words: TableWords & SideWords;
  columns: NumberColumn<Thing>[];
  /** in the comparison, when those that it compares differ in them, and in the copy of the table */
  rareColumns?: NumberColumn<Thing>[];
  /** all of the list by name; undefined until they are known */
  things?: Thing[];
  /** how many there will be, as far as that is known before */
  expected?: number;
  /** what the filters leave of them; all without it */
  found?: Thing[];
  /** the order the table starts with */
  start: string;
  picks: TablePicks;
  /** another order, or others to compare: no page of their own for the way back */
  onPicks: (change: Partial<TablePicks>) => void;
  /** shows those that are picked side by side */
  onSides: () => void;
  linkTo: (key: string) => { href: string; onPick: () => void };
  look?: string;
  /** how many can stand side by side; as many as there is room for without it */
  most?: number;
  /** the keys of those that do until somebody picks others; the first of the table without it */
  atFirst?: string[];
  /** rows of the comparison that are no number of the table */
  moreOf?: (compared: Thing[]) => SideRow[];
  /** says which stand side by side, to load what else the rows need */
  onCompared?: (keys: string[]) => void;
  /** what the numbers are for, over them */
  tools?: ComponentChildren;
  /** in the place of the table when the filters leave nothing */
  nothing: ComponentChildren;
  /** what to know about the numbers, under them */
  children?: ComponentChildren;
}

const ON_PHONE = 3;
/** as many as a comparison needs */
const TO_COMPARE = 2;

/** the table, or the comparison */
export function NumberForms<Thing extends TableThing>(props: NumberFormsProps<Thing>) {
  const { words, columns, things, expected, found = things, start, picks, onPicks } = props;
  const {
    rareColumns = [],
    onSides,
    linkTo,
    look,
    atFirst,
    moreOf,
    onCompared,
    tools,
    nothing,
    children,
  } = props;
  const isNarrow = useNarrow();
  const { most = isNarrow ? ON_PHONE : MOST_BESIDE } = props;
  const order = orderIn(columns, picks.sort, start);
  const picked = comparedIn(things ?? [], picks.compare, MOST_BESIDE);

  const isSideBySide = picks.form === "side";
  const compared = isSideBySide && picked.length === 0 ? firstOnes() : picked;
  const keys = compared.map(({ key }) => key);
  useEffect(() => {
    if (isSideBySide) {
      onCompared?.(keys);
    }
  }, [isSideBySide, keys.join()]);

  function firstOnes() {
    return atFirst
      ? comparedIn(things ?? [], atFirst, most)
      : sortedBy(columns, things ?? [], order).slice(0, TO_COMPARE);
  }

  if (isSideBySide) {
    return (
      <>
        {tools && <div class="number-tools">{tools}</div>}
        <NumberSides
          words={words}
          columns={[...columns, ...rareColumns.filter((one) => isDifferentIn(one, compared))]}
          things={things ?? []}
          compared={compared}
          // a link can have more than a phone offers
          most={Math.max(most, compared.length)}
          onPick={(compare) => onPicks({ compare })}
          linkTo={linkTo}
          look={look}
          more={moreOf?.(compared)}
        />
        {children}
      </>
    );
  }
  const sorted = found && sortedBy(columns, found, order);
  return (
    <>
      <div class="number-tools">
        {tools}
        <CopyButton
          text={() => tableText(words.name, [...columns, ...rareColumns], sorted ?? [])}
          label={t("list.copyTable")}
          look="chip"
          isEmpty={!sorted?.length}
        />
      </div>
      {found?.length === 0 ? (
        nothing
      ) : (
        <NumberTable
          words={words}
          columns={columns}
          things={sorted}
          expected={expected}
          order={order}
          onOrder={(next) => onPicks({ sort: sortOf(next, start) })}
          linkTo={linkTo}
          look={look}
          compared={keys}
          mostCompared={most}
          onCompare={(key) => onPicks({ compare: toggled(keys, key) })}
        />
      )}
      {children}
      <NumberPicks picked={picked} sideBySide={words.sideBySide} onOpen={onSides} />
    </>
  );
}

if (import.meta.env.MODE === "development") {
  NumberForms.displayName = "NumberForms";
}
