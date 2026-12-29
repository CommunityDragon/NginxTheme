// Things of one kind in rows, each a link to its page (lib/list-state): only what is near the window is drawn.
import type { ComponentChildren } from "preact";
import type { ListedThing, ListView } from "../lib/list-state";
import { TILE_GAP } from "./ArtTile";
import { PageLink } from "./PageLink";
import { RowsInSight } from "./RowsInSight";

/** how the things of a kind stand in their rows */
export interface ShelfLayout<Listed> {
  /** the class of the link around a thing */
  look: string;
  /** how wide one is at least */
  columnWidth: number;
  /** for that width */
  rowHeight: (width: number) => number;
  /** what is in the link; an empty one while the list is on its way */
  inside: (listed?: Listed) => ComponentChildren;
}

/** ShelfRows' props */
export interface ShelfRowsProps<Listed extends ListedThing> {
  state: Pick<ListView<Listed>, "linkTo">;
  /** undefined while they are on their way */
  things: (Listed | undefined)[];
  layout: ShelfLayout<Listed>;
  /** what a tile opens, besides the thing itself */
  partOf?: (listed: Listed) => string | undefined;
  /** only so many, where a heading leads to all */
  mostRows?: number;
}

/** the whole has its height from the start */
export function ShelfRows<Listed extends ListedThing>(props: ShelfRowsProps<Listed>) {
  const { state, things, layout, partOf, mostRows } = props;
  const { look, columnWidth, rowHeight, inside } = layout;
  return (
    <RowsInSight
      things={things}
      keyOf={(listed, index) => listed?.thing.id ?? String(index)}
      columnWidth={columnWidth}
      gap={TILE_GAP}
      rowHeight={rowHeight}
      mostRows={mostRows}
    >
      {(listed) =>
        listed ? (
          <PageLink
            state={state}
            to={{ kind: listed.kind, key: listed.thing.id, part: partOf?.(listed) }}
            class={look}
          >
            {inside(listed)}
          </PageLink>
        ) : (
          <span class={look}>{inside()}</span>
        )
      }
    </RowsInSight>
  );
}

if (import.meta.env.MODE === "development") {
  ShelfRows.displayName = "ShelfRows";
}
