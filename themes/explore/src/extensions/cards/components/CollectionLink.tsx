// The collection that something belongs to, in the line under its name: it leads to all that is in it.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { CardsState } from "../state/cards";
import type { Collectible } from "../state/files";
import { langOf } from "../state/names";

/** CollectionLink's props */
export interface CollectionLinkProps {
  state: CardsState;
  thing: Collectible;
}

/** nothing for what is in none */
export const CollectionLink: FunctionComponent<CollectionLinkProps> = ({ state, thing }) => {
  const { id, collection } = thing;
  if (!collection) {
    return null;
  }
  return (
    <PageLink
      state={state}
      to={{ kind: "collection", key: "", filters: { collection: [id] } }}
      class="owner-link"
      lang={langOf(state, collection)}
    >
      {collection}
    </PageLink>
  );
};

if (import.meta.env.MODE === "development") {
  CollectionLink.displayName = "CollectionLink";
}
