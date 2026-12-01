// The Long folders extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** any listing: long file names are fitted (state/names.ts); over 3000 rows (html.big, set by
 *  CD.enhanceListing) it is also windowed, and answers list:rows with the rows (lib/rows.ts) */
export default {
  name: "Long folders",
  description: "Fits long file names, and keeps folders with thousands of files fast.",
  activate: [{ rows: true }, { hook: "list:rows" }],
  contributes: { places: { list: 0, "list.body": 0 } },
} satisfies Manifest;
