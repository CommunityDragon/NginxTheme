// The CDN link builder's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** ?view=cdn */
export default {
  name: "CDN links",
  description: "Finds a file's address on Riot's own servers.",
  activate: [{ view: "cdn" }],
} satisfies Manifest;
