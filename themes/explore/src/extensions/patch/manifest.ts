// The patch picker's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the patch crumb's popover: fetched at idle (about 1 KB) so it is filled before it first opens
 *  (core places it by its real height), or on a press that comes first */
export default {
  name: "Patch picker",
  description: "Switches the folder you are in to another patch.",
  activate: [{ press: ".crumbs .patch" }, { exists: ".crumbs .patch", at: "idle" }],
  contributes: { places: { "patch.recent": 0 } },
} satisfies Manifest;
