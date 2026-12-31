// Things with their numbers in a table: a press on the name of a number sorts by it. The names stay in sight while
// the numbers scroll sideways, and the names of the numbers while the page scrolls down. Its styles are in
// styles/number-table.css.
import type { ComponentChildren } from "preact";
import { useMemo, useRef } from "preact/hooks";
import { useMovingRows } from "../lib/moving-rows";
import { useNearRows } from "../lib/near-rows";
import {
  BY_NAME,
  NO_NUMBER,
  type NumberColumn,
  nextOrder,
  type Order,
  type Sortable,
  type TableThing,
} from "../lib/number-table";
import { usePictureNear } from "../lib/pictures-together";
import { type RowFace, useRowsInTurn } from "../lib/rows-in-turn";
import { useColumnInSight, useSameScroll } from "../lib/same-scroll";
import { Icon } from "./Icon";
import { InnerLink } from "./InnerLink";

/** NumberTable's props */
export interface NumberTableProps<Thing extends TableThing> extends RowLook {
  words: Pick<TableWords, "name"> & Partial<TableWords>;
  columns: NumberColumn<Thing>[];
  /** in the order of the table; undefined until they are known */
  things?: Thing[];
  /** how many there will be, as far as that is known before */
  expected?: number;
  order: Order;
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
interface RowLook {
  /** to the page of one, when they have pages */
  linkTo?: (key: string) => { href: string; onPick: () => void };
  /** the class of the pictures: "is-wide" for weapons */
  look?: string;
  /** those that are picked to stand side by side */
  compared?: string[];
  /** how many can */
  mostCompared?: number;
  /** without it there is no column with buttons for that */
  onCompare?: (key: string) => void;
}

/** a real table for screen readers, also where its rows are laid out as grids */
export function NumberTable<Thing extends TableThing>(props: NumberTableProps<Thing>) {
  const { words, columns, things, expected = 0, order, onOrder, ...look } = props;
  const head = useRef<HTMLTableSectionElement>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  const wanted = things?.map((thing) => ({ key: thing.key, thing, columns, sorted: order.id }));
  const faces = useRowsInTurn(body, wanted ?? []);
  useSameScroll({ head, body });
  useColumnInSight({ head, body }, order.id);
  const places = things?.map(({ key }) => key).join() ?? "";
  useNearRows(body, places);
  useMovingRows(body, places);
  const hasPictures = things?.some(({ picture }) => picture !== undefined) ?? false;
  const press = (pressed: Sortable) => onOrder(nextOrder(order, pressed));

  return (
    <table
      class={`number-table ${look.look ?? ""} ${look.onCompare ? "" : "is-alone"}`}
      style={{ "--columns": columns.map(roomFor).join(" ") }}
    >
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
          {look.onCompare && (
            <th scope="col" class="number-table__add">
              <span>{words.sideBySide}</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody ref={body}>
        {things
          ? things.map((thing, place) => (
              <Row
                key={thing.key}
                {...look}
                thing={thing}
                face={faces[place]}
                hasPictures={hasPictures}
                compareText={words.compare?.(thing.name)}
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

/** words that a line only breaks with a hyphen */
const WORDS = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]+/gu;
const MOST_LETTERS = 10;
const LETTER = 6.9;
const SIDES = 12;

/** the column under a name: as wide as its longest word, of which a very long one is hyphenated */
function roomFor<Thing>({ name, letters: own = 0 }: NumberColumn<Thing>) {
  const letters = Math.max(0, ...(name.match(WORDS) ?? []).map((word) => word.length));
  const width = Math.ceil(Math.max(own, Math.min(letters, MOST_LETTERS)) * LETTER) + SIDES;
  return `minmax(max(var(--cell), ${width}px), 1fr)`;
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

/** the numbers of a row */
interface Face<Thing extends TableThing> extends RowFace {
  thing: Thing;
  columns: NumberColumn<Thing>[];
  /** the column that the table is sorted by */
  sorted: string;
}

/** Row's props */
interface RowProps<Thing extends TableThing> extends RowLook {
  thing: Thing;
  /** its numbers; undefined until it is its turn */
  face?: Face<Thing>;
  hasPictures: boolean;
  compareText?: string;
}

function Row<Thing extends TableThing>(props: RowProps<Thing>) {
  const { thing, face, linkTo, hasPictures } = props;
  const { compared = [], mostCompared = 0, onCompare, compareText } = props;
  const { key, name, lang, picture, ring } = thing;
  const isCompared = compared.includes(key);
  // most presses change nothing in most of the rows
  const numbers = useMemo(() => face && cellsOf(face), [face]);

  if (!numbers) {
    return (
      <tr data-key={key} aria-busy>
        <td />
      </tr>
    );
  }
  const title = (
    <>
      {hasPictures && <RowPicture picture={picture} ring={ring} />}
      <b>{name}</b>
    </>
  );
  return (
    <tr data-key={key}>
      <th scope="row" class="number-table__name">
        {linkTo ? (
          <InnerLink {...linkTo(key)} lang={lang}>
            {title}
          </InnerLink>
        ) : (
          <span lang={lang}>{title}</span>
        )}
      </th>
      {numbers}
      {onCompare && (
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
      )}
    </tr>
  );
}

/** its picture is there from the start and gets its address later: a new element costs a phone much more */
function RowPicture({ picture, ring }: Pick<TableThing, "picture" | "ring">) {
  const box = useRef<HTMLSpanElement>(null);
  const shown = usePictureNear(box, picture);
  return (
    <span ref={box} class="number-table__picture" style={ring && { "--ring": ring }}>
      {picture && <img src={shown || undefined} alt="" />}
    </span>
  );
}

const cellsOf = <Thing extends TableThing>({ thing, columns, sorted }: Face<Thing>) =>
  columns.map((column) => (
    <td key={column.id} class={sorted === column.id ? "num is-sorted" : "num"}>
      <NumberText column={column} thing={thing} />
    </td>
  ));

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
