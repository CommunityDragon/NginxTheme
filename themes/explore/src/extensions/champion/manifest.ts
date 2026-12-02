// The champion view's manifest: its view.
import type { Manifest } from "../../api";

/** the champions folder (a path view, boot.ts) */
export default {
  name: "Champions",
  description: "Champions with their skins and abilities, on the champions folder.",
  page: true,
  contributes: { view: true, places: { "view.root": true } },
} satisfies Manifest;
