// Things with their numbers in a table: a press on the name of a number sorts by it. The names stay in sight while
// the numbers scroll sideways, and the names of the numbers while the page scrolls down. Its styles are in
// styles/number-table.css.
import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";
import { useMovingRows } from "../lib/moving-rows";
import {
  BY_NAME,
  NO_NUMBER,
  type NumberColumn,
  nextOrder,
  type Order,
  type Sortable,
  type TableThing,
} from "../lib/number-table";
import { useColumnInSight, useSameScroll } from "../lib/same-scroll";
import { Icon } from "./Icon";
import { InnerLink } from "./InnerLink";

/** NumberTable's props */
export interface NumberTableProps<Thing extends TableThing> extends RowLook<Thing> {
  words: TableWords;
  /** in the order of the table; undefined until they are known */
  things?: Thing[];
  /** how many there will be, as far as that is known before */
  expected?: number;
  onOrder: (order: Order) => void;
}

/** what the table says, in the page's language */
export interface TableWords {
  /** over the names */
  name: string;
  /** over the buttons that put one beside others */
  sideBySide: string;
  /** what the button of one does */
  compare: (name: string) => string;
}

/** what the rows have in common */
interface RowLook<Thing extends TableThing> {
  columns: NumberColumn<Thing>[];
  order: Order;
  /** to the page of one */
  linkTo: (key: string) => { href: string; onPick: () => void };
  /** the class of the pictures: "is-wide" for weapons */
  look?: string;
  /** those that are picked to stand side by side */
  compared: string[];
  /** how many can */
  mostCompared: number;
  onCompare: (key: string) => void;
}

/** a real table for screen readers, also where its rows are laid out as grids */
export function NumberTable<Thing extends TableThing>(props: NumberTableProps<Thing>) {
  const { words, things, expected = 0, onOrder, ...look } = props;
  const { columns, order } = look;
  const head = useRef<HTMLTableSectionElement>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  useSameScroll({ head, body });
  useColumnInSight({ head, body }, order.id);
  useMovingRows(body, things?.map(({ key }) => key).join() ?? "");
  const hasPictures = things?.some(({ picture }) => picture !== undefined) ?? false;
  const press = (pressed: Sortable) => onOrder(nextOrder(order, pressed));

  return (
    <table class={`number-table ${look.look ?? ""}`} style={{ "--count": columns.length }}>
      <thead ref={head}>
        <tr>
          <SortHead look="number-table__name" column={BY_NAME} order={order} onPress={press}>
            {words.name}
          </SortHead>
          {columns.map((column) => (
            <SortHead key={column.id} column={column} order={order} onPress={press}>
              {column.name}
            </SortHead>
          ))}
          <th scope="col" class="number-table__add">
            <span>{words.sideBySide}</span>
          </th>
        </tr>
      </thead>
      <tbody ref={body}>
        {things
          ? things.map((thing) => (
              <Row
                key={thing.key}
                {...look}
                thing={thing}
                hasPictures={hasPictures}
                compareText={words.compare(thing.name)}
              />
            ))
          : Array.from({ length: expected }, (_, row) => (
              <tr key={row} aria-busy>
                <td />
              </tr>
            ))}
      </tbody>
    </table>
  );
}

if (import.meta.env.MODE === "development") {
  NumberTable.displayName = "NumberTable";
}

/** SortHead's props */
interface SortHeadProps {
  look?: string;
  column: Sortable;
  order: Order;
  onPress: (column: Sortable) => void;
  children: ComponentChildren;
}

const directionOf = (isMostFirst: boolean) => (isMostFirst ? "descending" : "ascending");

function SortHead({ look = "", column, order, onPress, children }: SortHeadProps) {
  const isSorted = order.id === column.id;
  return (
    <th
      scope="col"
      class={isSorted ? `${look} is-sorted` : look}
      aria-sort={isSorted ? directionOf(order.isMostFirst) : undefined}
    >
      <button type="button" onClick={() => onPress(column)}>
        <Icon name="down" class={order.isMostFirst ? "sm" : "sm is-up"} />
        <span>{children}</span>
      </button>
    </th>
  );
}

/** Row's props */
interface RowProps<Thing extends TableThing> extends RowLook<Thing> {
  thing: Thing;
  hasPictures: boolean;
  compareText: string;
}

function Row<Thing extends TableThing>(props: RowProps<Thing>) {
  const { thing, columns, order, linkTo, hasPictures } = props;
  const { compared, mostCompared, onCompare, compareText } = props;
  const { key, name, lang, picture, ring } = thing;
  const isCompared = compared.includes(key);

  return (
    <tr data-key={key}>
      <th scope="row" class="number-table__name">
        <InnerLink {...linkTo(key)} lang={lang}>
          {hasPictures && (
            <span class="number-table__picture" style={ring && { "--ring": ring }}>
              {picture && <img src={picture} alt="" loading="lazy" decoding="async" />}
            </span>
          )}
          <b>{name}</b>
        </InnerLink>
      </th>
      {columns.map((column) => (
        <td key={column.id} class={order.id === column.id ? "num is-sorted" : "num"}>
          <NumberText column={column} thing={thing} />
        </td>
      ))}
      <td class="number-table__add">
        <button
          type="button"
          aria-pressed={isCompared}
          aria-label={compareText}
          title={compareText}
          disabled={!isCompared && compared.length >= mostCompared}
          onClick={() => onCompare(key)}
        >
          <Icon name={isCompared ? "check" : "plus"} class="sm" />
        </button>
      </td>
    </tr>
  );
}

/** NumberText's props */
interface NumberTextProps<Thing> {
  column: NumberColumn<Thing>;
  thing: Thing;
}

function NumberText<Thing>({ column, thing }: NumberTextProps<Thing>) {
  const value = column.read(thing);
  if (value === null) {
    return NO_NUMBER;
  }
  const about = column.about?.(thing);
  return (
    <>
      {column.write(value, thing)}
      {about && <small>{about}</small>}
    </>
  );
}
