// The grid view's manifest: when its code loads and the class boot.ts sets for it.
import type { Manifest } from "../../core/ext/api";

/** html.is-grid-view (boot: ?view=grid, cd.prefs.view, or an all-image / skins folder) or the
 *  list/grid toggle */
export default {
  name: "Grid view",
  description: "Shows a folder's images as a grid of thumbnails.",
  activate: [{ press: "[data-view]" }, { html: "is-grid-view" }],
  contributes: { reserve: ["is-grid-view"], places: { "list.after": 0 } },
} satisfies Manifest;
