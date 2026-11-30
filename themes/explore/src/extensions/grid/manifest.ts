// The grid view's manifest: when its code loads and the class boot.ts sets for it.
import type { Manifest } from "../../core/ext/api";

/** html.gv (boot: ?view=grid, cd.prefs.view, or an all-image / skins folder) or the list/grid
 *  toggle */
export default {
  name: "Grid view",
  description: "Shows a folder's images as a grid of thumbnails.",
  activate: [{ press: "[data-view]" }, { html: "gv" }],
  contributes: { reserve: ["gv"] },
} satisfies Manifest;
