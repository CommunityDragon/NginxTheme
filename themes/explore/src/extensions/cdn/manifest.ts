// The CDN link builder's manifest: its view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=cdn */
export default {
  name: "CDN links",
  description: "Finds a file's address on Riot's own servers.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true, overlay: true } },
} satisfies Manifest;
