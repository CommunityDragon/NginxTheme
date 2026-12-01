// The emblem view's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the summoner and ranked emblem folders (path views, boot.ts) */
export default {
  name: "Emblems",
  description: "Summoner and ranked emblems as a gallery.",
  activate: [{ view: "emblem" }],
  contributes: { places: { "view.root": 0 } },
} satisfies Manifest;
