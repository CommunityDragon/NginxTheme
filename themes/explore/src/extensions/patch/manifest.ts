// The patch picker's manifest: its trigger, when it starts and its place.
import type { Manifest } from "../../api";

/** the patch crumb's popover: started at idle (about 1 KB) so it is filled before it first opens
 *  (core places it by its real height), or on a press that comes first */
export default {
  name: "Patch picker",
  description: "Switches the folder you are in to another patch.",
  page: true,
  start: { when: { exists: ".crumbs .patch" }, at: "idle" },
  contributes: { triggers: { "patch.menu": true }, places: { "patch.recent": true } },
} satisfies Manifest;
