// The Sorting extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the listing's column heads sort in place; until this activates (or when it is off) they are
 *  nginx's plain sort links */
export default {
  name: "Sorting",
  description: "Sorts a folder by name, size or date without reloading.",
  activate: [{ press: "#list thead a" }],
  prefetch: [{ hover: "#list thead a" }],
} satisfies Manifest;
