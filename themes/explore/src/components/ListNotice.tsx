// What is in the place of a list or a page of a view (lib/list-state) while there is nothing to show.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { ListedThing, ListView } from "../lib/list-state";
import { CardsNotice } from "./CardsNotice";
import { PageLink } from "./PageLink";

/** ListNotice's props */
export interface ListNoticeProps {
  state: Pick<ListView<ListedThing>, "status" | "again" | "linkTo">;
  /** the files could not be loaded, and what the button says that tries it again */
  failed: string;
  again: string;
  /** the version does not have the list that shows either */
  isMissing?: boolean;
  /** the version does not have the thing, and the list that it would be in */
  missing: string;
  list: { kind: string; name: string };
  /** the shape of the page while its files are on their way */
  children?: ComponentChildren;
}

/** why there is nothing, and what helps */
export const ListNotice: FunctionComponent<ListNoticeProps> = (props) => {
  const { state, isMissing, failed, again, missing, list, children } = props;
  switch (isMissing ? "none" : state.status.value) {
    case "failed":
      return (
        <CardsNotice>
          <p>{failed}</p>
          <button type="button" class="btn" onClick={state.again}>
            {again}
          </button>
        </CardsNotice>
      );
    case "none":
      return (
        <CardsNotice>
          <p>{missing}</p>
          <PageLink state={state} to={{ kind: list.kind, key: "" }} class="btn">
            {list.name}
          </PageLink>
        </CardsNotice>
      );
    default:
      return <>{children}</>;
  }
};

if (import.meta.env.MODE === "development") {
  ListNotice.displayName = "ListNotice";
}
