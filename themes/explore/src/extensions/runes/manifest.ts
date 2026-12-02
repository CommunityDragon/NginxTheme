// The Runes extension's manifest: its view.
import type { Manifest } from "../../api";

/** ?view=runes */
export default {
  name: "Runes",
  description: "Runes and their trees, from the game data.",
  page: true,
  contributes: { view: true, places: { "view.root": true } },
} satisfies Manifest;
