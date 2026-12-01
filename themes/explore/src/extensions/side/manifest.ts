// The Sidebar extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the left column only exists on wide screens, on folder pages; its Location and Recent stay
 *  under every view (CD.view: ?view=, ?bin= or a path view), which only drops the details panel */
export default {
  name: "Sidebar",
  description: "Location and recently visited folders, on wide screens.",
  activate: [{ page: "dir", minWidth: 1241, at: "idle" }],
  live: true,
  contributes: { places: { "side.panel": 0 } },
} satisfies Manifest;
