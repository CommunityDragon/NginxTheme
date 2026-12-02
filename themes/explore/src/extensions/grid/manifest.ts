// The grid view's manifest: its trigger, when it starts and the class boot.ts sets for it.
import type { Manifest } from "../../api";

/** html.is-grid-view (boot: ?view=grid, cd.prefs.view, or an all-image / skins folder) or the
 *  list/grid toggle */
export default {
  name: "Grid view",
  description: "Shows a folder's images as a grid of thumbnails.",
  page: true,
  start: { when: { html: "is-grid-view" } },
  contributes: {
    reserve: ["is-grid-view"],
    triggers: { "list.view": true },
    places: { "list.after": true },
  },
} satisfies Manifest;
