// The details panel's manifest: its place (which says when it starts) and what boot.ts sets up
// for it.
import type { Manifest } from "../../api";

/** every plain folder listing: the "This folder" / file panel in aside#details. Its column (dp)
 *  and the phone sheet's spacer for a shared #f= link (has-shared-file) are set by boot.ts before
 *  the first paint */
export default {
  name: "Details panel",
  description: "The panel beside a folder: its links, or the selected file's preview and facts.",
  page: true,
  contributes: {
    reserve: ["dp", "has-shared-file"],
    places: { details: true },
    provides: ["details:panel"],
  },
} satisfies Manifest;
