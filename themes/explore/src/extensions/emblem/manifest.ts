// The emblem view's manifest: its view.
import type { Manifest } from "../../api";

/** the summoner and ranked emblem folders (path views, boot.ts) */
export default {
  name: "Emblems",
  description: "Summoner and ranked emblems as a gallery.",
  page: true,
  contributes: { view: true, places: { "view.root": true } },
} satisfies Manifest;
