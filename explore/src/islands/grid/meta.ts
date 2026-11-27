import type { IslandMeta } from "../../core/islands";

// html.gv (boot: ?view=grid, cd.prefs.view, or an all-image / skins folder) or the list/grid toggle
export default {
  on: "[data-view]",
  when: () => document.documentElement.classList.contains("gv"),
} satisfies IslandMeta;
