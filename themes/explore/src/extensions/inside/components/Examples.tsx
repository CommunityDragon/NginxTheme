// What to try, while nothing is asked.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { examplesOf } from "../state/places";
import type { Search } from "../state/search";

/** Examples's props */
export interface ExamplesProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
}

/** a few searches to start with */
export const Examples: FunctionComponent<ExamplesProps> = ({ t, search }) => (
  <div class="inside-examples">
    <span>{t("try")}</span>
    {examplesOf(search.patch.split("/")[0], t).map((text) => (
      <button type="button" onClick={() => search.ask({ text })}>
        {text}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  Examples.displayName = "Examples";
}
