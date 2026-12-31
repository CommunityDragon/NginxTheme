// A few things side by side: a column for each, the best value of every number marked, and how far the others are
// from it. The name over a column opens the list of all to put another one there. Its styles are in
// styles/number-table.css.
import type { VNode } from "preact";
import {
  behindBest,
  bestOf,
  NO_NUMBER,
  type NumberColumn,
  type TableThing,
} from "../lib/number-table";
import { FilterSelect } from "./FilterSelect";
import { Icon } from "./Icon";
import { InnerLink } from "./InnerLink";

/** NumberSides' props */
export interface NumberSidesProps<Thing extends TableThing> {
  words: SideWords;
  columns: NumberColumn<Thing>[];
  /** all to choose from */
  things: Thing[];
  compared: Thing[];
  /** how many can stand here */
  most: number;
  onPick: (keys: string[]) => void;
  linkTo: (key: string) => { href: string; onPick: () => void };
  /** the class of the pictures: "is-wide" for weapons */
  look?: string;
  /** rows after those of the numbers */
  more?: SideRow[];
}

export interface SideWords {
  /** what an empty column's list is called */
  add: string;
  /** what is read out beside the best value */
  best: string;
}

/** a row that is no number of the table; it has a cell for each of those that are compared */
export interface SideRow {
  id: string;
  name: string;
  lang?: string;
  cells: SideCell[];
}

interface SideCell {
  value: string;
  /** smaller, beside it */
  about?: string;
  isBest?: boolean;
}

/** its rows are there before the numbers */
export function NumberSides<Thing extends TableThing>(props: NumberSidesProps<Thing>) {
  const { words, columns, things, compared, most, onPick, linkTo, look = "" } = props;
  const places = Array.from({ length: most }, (_, place) => place);
  // what none of them has says nothing
  const told = columns.filter(({ read }) => compared.some((thing) => read(thing) !== null));
  const rows = [...told.map((column) => rowOf(column, compared)), ...(props.more ?? [])];
  const hasPictures = things.some(({ picture }) => picture !== undefined);

  function put(place: number, key: string) {
    const keys = places.map((one) => (one === place ? key : (compared[one]?.key ?? "")));
    onPick(keys.filter(Boolean));
  }

  return (
    <table class={`numbers-card number-sides ${look}`} style={{ "--places": most }}>
      <thead>
        <tr>
          <td />
          {places.map((place) => (
            <th key={place} scope="col">
              {hasPictures && <Face thing={compared[place]} linkTo={linkTo} />}
              <span lang={compared[place]?.lang}>
                <FilterSelect
                  label={words.add}
                  choices={things
                    .filter((thing) => thing === compared[place] || !compared.includes(thing))
                    .map(({ key, name }) => ({ id: key, name }))}
                  picked={compared[place]?.key ?? ""}
                  onPick={(key) => put(place, key)}
                />
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row" lang={row.lang}>
              {row.name}
            </th>
            {places.map((place) => (
              <Cell key={place} cell={row.cells[place]} best={words.best} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

if (import.meta.env.MODE === "development") {
  NumberSides.displayName = "NumberSides";
}

/** a thing without the number has a dash */
function rowOf<Thing extends TableThing>(column: NumberColumn<Thing>, compared: Thing[]): SideRow {
  const best = bestOf(column, compared);
  const cells = compared.map((thing): SideCell => {
    const value = column.read(thing);
    if (value === null) {
      return { value: NO_NUMBER };
    }
    const isBest = value === best;
    const isBehind = best !== undefined && !isBest;
    return {
      value: column.write(value, thing),
      about: isBehind ? behindBest(column, value, best) : column.about?.(thing),
      isBest,
    };
  });
  return { id: column.id, name: column.name, cells };
}

/** Face's props */
interface FaceProps {
  thing?: TableThing;
  linkTo: NumberSidesProps<TableThing>["linkTo"];
}

/** the picture leads to the page of the thing; without one its place is there */
function Face({ thing, linkTo }: FaceProps): VNode {
  if (!thing) {
    return <span class="number-sides__picture" />;
  }
  const { key, name, picture, pictureLarge = picture, ring } = thing;
  return (
    <InnerLink {...linkTo(key)} class="number-sides__picture" title={name}>
      {pictureLarge && <img src={pictureLarge} alt={name} style={ring && { "--ring": ring }} />}
    </InnerLink>
  );
}

/** Cell's props */
interface CellProps {
  /** none for a column without a thing */
  cell?: SideCell;
  best: string;
}

function Cell({ cell, best }: CellProps) {
  if (!cell) {
    return <td />;
  }
  const { value, about, isBest } = cell;
  return (
    <td class={isBest ? "num is-best" : "num"}>
      <span class="number-sides__value">
        {isBest && (
          <>
            <Icon name="check" class="sm" />
            <span class="number-sides__best">{best}</span>
          </>
        )}
        {value}
      </span>
      {about && <small>{about}</small>}
    </td>
  );
}
