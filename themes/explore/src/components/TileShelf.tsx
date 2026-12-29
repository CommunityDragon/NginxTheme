// The things of a kind under a heading on the page of another one: all skins of a weapon, the other skins of a
// champion. Only what is near the window is drawn.
import type { ListedThing, ListTargetOf, ListView } from "../lib/list-state";
import { Icon } from "./Icon";
import { PageLink } from "./PageLink";
import { type ShelfLayout, ShelfRows } from "./ShelfRows";

/** TileShelf's props */
export interface TileShelfProps<Listed extends ListedThing> {
  state: Pick<ListView<Listed>, "linkTo">;
  title: string;
  /** of the title, when it is not in the page's language */
  lang?: string;
  /** the page that the heading leads to */
  to?: ListTargetOf<ListedThing>;
  things: Listed[];
  layout: ShelfLayout<Listed>;
  /** only so many rows, where the heading leads to all */
  mostRows?: number;
}

/** nothing when there are none */
export function TileShelf<Listed extends ListedThing>(props: TileShelfProps<Listed>) {
  const { state, title, lang, to, things, layout, mostRows } = props;
  if (things.length === 0) {
    return null;
  }
  const heading = (
    <>
      <span lang={lang}>{title}</span>
      <span class="num">{things.length.toLocaleString(window.CD.lang)}</span>
    </>
  );

  return (
    <section class="numbers-group">
      <h3>
        {to ? (
          <PageLink state={state} to={to} class="shelf-link">
            {heading}
            <Icon name="right" class="sm" />
          </PageLink>
        ) : (
          heading
        )}
      </h3>
      <ShelfRows state={state} things={things} layout={layout} mostRows={mostRows} />
    </section>
  );
}

if (import.meta.env.MODE === "development") {
  TileShelf.displayName = "TileShelf";
}
