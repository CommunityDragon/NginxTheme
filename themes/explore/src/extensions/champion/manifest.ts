// The champion view's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the champions folder (a path view, boot.ts) */
export default {
  name: "Champions",
  description: "Champions with their skins and abilities, on the champions folder.",
  activate: [{ view: "champion" }],
  contributes: { places: { "view.root": 0 } },
} satisfies Manifest;
