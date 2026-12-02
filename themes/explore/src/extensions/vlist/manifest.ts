// The Long folders extension's manifest: its places (which say when it starts) and the rows it
// provides.
import type { Manifest } from "../../api";

/** any listing: long file names are fitted (state/names.ts); over 3000 rows (html.big, set by
 *  CD.enhanceListing) it is also windowed, and provides the rows (LIST_ROWS, lib/rows.ts) */
export default {
  name: "Long folders",
  description: "Fits long file names, and keeps folders with thousands of files fast.",
  page: true,
  contributes: { provides: ["list:rows"], places: { list: true, "list.body": true } },
} satisfies Manifest;
