// The search fields, in the hero and in the nav, before the search itself has loaded (the search
// is a chunk of its own, search/search.ts). page/page.ts calls the two functions for them:
//   - initSearchFields, before the page shows: makes what the page hands the search
//     (search/search-context.ts) and shows its scope in the fields and pills (show-scope.ts), so
//     nothing changes when the search loads
//   - loadSearchWhenIdle (load-search.ts), after the page shows: loads the search once the page is
//     idle or a field is used, and wires the keyboard shortcuts
import { makeSearchContext } from "../../search/search-context.ts";
import { showScope } from "./show-scope.ts";

/**
 * Makes the search's context and shows its scope in the search fields.
 *
 * @param inFolder whether the page is a folder (makeSearchContext)
 * @returns the context, for loadSearchWhenIdle
 */
export function initSearchFields(inFolder = true) {
  const searchContext = makeSearchContext(inFolder);
  showScope(searchContext);
  return searchContext;
}
