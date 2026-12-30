// The guardians, boards, card backs, emotes and icons that the filters leave: all of a kind, or some of each.
import type { FunctionComponent } from "preact";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import { isCollectible } from "../state/address";
import type { CardsState } from "../state/cards";
import type { ListedCollectible } from "../state/collectibles";
import { type Group, kindsIn } from "../state/lists";
import { layoutOf } from "./collectibles";

/** CollectibleShelves' props */
export interface CollectibleShelvesProps {
  t: Translate;
  state: CardsState;
}

/** on the page with some of each kind there are only so many rows */
const MOST_ROWS = 2;
/** more than fill a window, or those rows */
const BLANKS = 60;

const shelfOf = ({ id, kind, things }: Group) =>
  ({ id, kind, things: things.map((thing) => ({ kind, thing })) }) as Shelf<ListedCollectible>;

/** the headings of that page lead to the lists */
export const CollectibleShelves: FunctionComponent<CollectibleShelvesProps> = ({ t, state }) => {
  const { kind: list } = state.picks.value;
  const isOverview = list === "collection";
  return (
    <Shelves<ListedCollectible>
      state={state}
      shelves={state.groups.value.map(shelfOf)}
      blanks={() =>
        kindsIn(list)
          .filter(isCollectible)
          .map((kind) => ({ id: kind, kind, things: Array.from({ length: BLANKS }) }))
      }
      layoutOf={(kind) => layoutOf(t, state, kind)}
      nameOf={({ id }) => t(id)}
      headingTo={({ kind }) => (isOverview ? { kind, key: "" } : undefined)}
      mostRows={isOverview ? MOST_ROWS : undefined}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  CollectibleShelves.displayName = "CollectibleShelves";
}
