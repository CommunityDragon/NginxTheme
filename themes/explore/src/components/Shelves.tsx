// The things of a list that the filters leave, under their headings (lib/list-state).
import type { ComponentChildren } from "preact";
import type { ListedThing, ListTargetOf, ListView } from "../lib/list-state";
import { Icon } from "./Icon";
import { NoMatch } from "./NoMatch";
import { PageLink } from "./PageLink";
import { type ShelfLayout, ShelfRows } from "./ShelfRows";

/** things of a kind under a heading; they are undefined while the list is on its way */
export interface Shelf<Listed extends ListedThing> {
  id: string;
  kind: Listed["kind"];
  things: (Listed | undefined)[];
}

/** Shelves' props */
export interface ShelvesProps<Listed extends ListedThing> {
  state: Pick<ListView<Listed>, "isListed" | "nearest" | "type" | "clearFilters" | "linkTo">;
  /** those that are found */
  shelves: Shelf<Listed>[];
  /** those that stand in their place until the list is there */
  blanks: () => Shelf<Listed>[];
  layoutOf: (kind: Listed["kind"]) => ShelfLayout<Listed>;
  nameOf: (shelf: Shelf<Listed>) => ComponentChildren;
  /** the page that a heading leads to, when it has one */
  headingTo?: (shelf: Shelf<Listed>) => ListTargetOf<Listed> | undefined;
  /** what a tile opens, besides the thing itself */
  partOf?: (listed: Listed) => string | undefined;
  /** only so many rows of each, where a heading leads to all */
  mostRows?: number;
  /** when nothing is found, and what the button says that takes the filters away */
  none: string;
  clear: string;
}

/** each shelf has its height from the start */
export function Shelves<Listed extends ListedThing>(props: ShelvesProps<Listed>) {
  const { state, blanks, none, clear } = props;
  const isListed = state.isListed.value;

  const shelves = isListed ? props.shelves : blanks();
  if (shelves.length === 0) {
    return (
      <NoMatch
        text={none}
        nearest={state.nearest.value}
        onNearest={state.type}
        clear={clear}
        onClear={state.clearFilters}
      />
    );
  }

  return (
    <>
      {shelves.map((shelf) => (
        <section key={shelf.id} class="numbers-group" aria-busy={!isListed}>
          <h3>
            <Heading {...props} shelf={shelf} />
          </h3>
          <ShelfRows
            state={state}
            things={shelf.things}
            layout={props.layoutOf(shelf.kind)}
            partOf={props.partOf}
            mostRows={props.mostRows}
          />
        </section>
      ))}
    </>
  );
}

if (import.meta.env.MODE === "development") {
  Shelves.displayName = "Shelves";
}

type ShelfProps<Listed extends ListedThing> = ShelvesProps<Listed> & { shelf: Shelf<Listed> };

function Heading<Listed extends ListedThing>(props: ShelfProps<Listed>) {
  const { state, shelf, nameOf, headingTo } = props;
  const target = headingTo?.(shelf);

  const count = state.isListed.value && (
    <span class="num">{shelf.things.length.toLocaleString(window.CD.lang)}</span>
  );
  if (!target) {
    return (
      <>
        {nameOf(shelf)}
        {count}
      </>
    );
  }
  return (
    <PageLink state={state} to={target} class="shelf-link">
      {nameOf(shelf)}
      {count}
      <Icon name="right" class="sm" />
    </PageLink>
  );
}
