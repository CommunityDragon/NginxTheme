// The Search extension's manifest: when its code loads.

import type { Manifest } from "../../core/ext/api";

/** the search palette: the search buttons (hero, nav, 404 page), "/" and Ctrl+K. Fetched when the
 *  pointer reaches a search button and when a menu opens, so the first open is usually instant */
export default {
  name: "Search",
  description: "Searches every file of a patch by name.",
  loadFail: "Search could not load. Check your connection and try again.",
  activate: [
    { press: "[data-search]", run: "search.open" },
    { focus: "[data-search]" },
    { hook: "nav:open" /* NAV_OPEN_HOOK, lib/events.ts */ },
  ],
  prefetch: [{ hover: "[data-search]" }],
  contributes: {
    commands: [{ id: "search.open", keys: ["/", "mod+k"], input: true }],
    places: { overlay: 0 },
  },
} satisfies Manifest;
