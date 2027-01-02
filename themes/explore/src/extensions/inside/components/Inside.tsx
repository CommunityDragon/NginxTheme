// The page: the parts of the game, the fields, then the files found or the one notice that fits.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Search } from "../state/search";
import { Examples } from "./Examples";
import { FoundFiles } from "./FoundFiles";
import { Notice } from "./Notice";
import { Placeholder } from "./Placeholder";
import { PlacesBar } from "./PlacesBar";
import { SearchFields } from "./SearchFields";

/** Inside's and PatchSelect's props */
export interface InsideProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
  /** aborted when the extension turns off */
  ended: AbortSignal;
}

/** the fields and what the search gave */
export const Inside: FunctionComponent<Pick<InsideProps, "t" | "search">> = ({ t, search }) => (
  <>
    <PlacesBar t={t} search={search} />
    <SearchFields t={t} search={search} />
    {results(t, search)}
  </>
);

if (import.meta.env.MODE === "development") {
  Inside.displayName = "Inside";
}

function results(t: Translate, search: Search) {
  const status = search.status.value;
  if (status === "idle") {
    return <Examples t={t} search={search} />;
  }
  if (search.found.value?.files.length) {
    return <FoundFiles t={t} search={search} />;
  }
  return status === "waiting" ? <Placeholder t={t} /> : <Notice t={t} search={search} />;
}
