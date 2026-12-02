// The Sidebar extension's manifest: its place, which says when it starts.
import type { Manifest } from "../../api";

/** the left column only exists on wide screens, on folder pages; its Location and Recent stay
 *  under every view (CD.view: ?view=, ?bin= or a path view), which only drops the details panel */
export default {
  name: "Sidebar",
  description: "Location and recently visited folders, on wide screens.",
  page: true,
  contributes: { places: { "side.panel": true } },
} satisfies Manifest;
