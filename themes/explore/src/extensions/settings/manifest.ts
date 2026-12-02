// The Settings extension's manifest: its trigger, when it starts and its place.
import type { Manifest } from "../../api";

/** the gear button in the nav (the settings.button trigger; the phone menu's Settings clicks it
 *  too), and whenever a menu opens (NAV_OPEN_HOOK, lib/events.ts: Settings is one tap away there).
 *  The chunk is fetched a moment after load, so the first open is instant. Required: the extension
 *  switches live here */
export default {
  name: "Settings",
  description: "Language, theme, density and the extension switches.",
  page: true,
  required: true,
  start: { on: "nav:open" },
  prefetch: { at: "idle", after: 2500 },
  contributes: { triggers: { "settings.button": true }, places: { overlay: true } },
} satisfies Manifest;
