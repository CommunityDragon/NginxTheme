// What the BIN viewer shows: the filter, the type, the tab, the selection and the open objects.
import type { BinFile } from "./data";

/** what the view shows; the list, the side index and the details card all read it */
export interface ViewState {
  /** the filter's text, as typed */
  query: string;
  /** the type picked in the side index, "" for all */
  type: string;
  /** "tree" or "json" */
  tab: string;
  /** the selected object's key */
  selected: string;
  /** the objects opened by hand */
  open: Set<string>;
}

/** the object in the URL's hash is selected and open, else the first one */
export function viewState(bin: BinFile, hashKey: string): ViewState {
  const selected = bin.byKey.has(hashKey) ? hashKey : bin.all[0]?.[0] || "";
  return {
    query: "",
    type: "",
    tab: "tree",
    selected,
    open: new Set(selected ? [selected] : []),
  };
}
