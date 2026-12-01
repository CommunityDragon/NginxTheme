// The Runes extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** ?view=runes */
export default {
  name: "Runes",
  description: "Runes and their trees, from the game data.",
  activate: [{ view: "runes" }],
  contributes: { places: { "view.root": 0 } },
} satisfies Manifest;
