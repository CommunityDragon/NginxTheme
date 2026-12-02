// The Search extension's manifest: its trigger, command and place.
import type { Manifest } from "../../api";

/** the search palette: the search buttons (hero, nav, 404 page: the search.button trigger), "/"
 *  and Ctrl+K. Fetched when the pointer reaches a search button, and started when a menu opens
 *  (NAV_OPEN_HOOK, lib/events.ts), so the first open is usually instant */
export default {
  name: "Search",
  description: "Searches every file of a patch by name.",
  page: true,
  start: { on: "nav:open" },
  contributes: {
    triggers: { "search.button": { run: "search.open" } },
    commands: { "search.open": { keys: ["/", "mod+k"], input: true } },
    places: { overlay: true },
  },
} satisfies Manifest;
