// The Settings extension's manifest: when its code loads.

import type { Manifest } from "../../core/ext/api";

/** the gear button in the nav (the phone menu's Settings clicks it too), and whenever a menu opens
 *  (navmenu's nav:open: Settings is one tap away there). The chunk is fetched a moment after load,
 *  so the first open is instant. Only a bare data-set: the cdn tool's option chips carry
 *  data-set="key=value". Required: the extension switches live here */
export default {
  name: "Settings",
  description: "Language, theme, density and the extension switches.",
  activate: [{ press: '[data-set=""]' }, { hook: "nav:open" /* NAV_OPEN_HOOK, lib/events.ts */ }],
  prefetch: [{ hover: '[data-set=""]' }, { at: "idle", after: 2500 }],
  required: true,
  contributes: { places: { overlay: 0 } },
} satisfies Manifest;
