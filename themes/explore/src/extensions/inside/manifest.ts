// The search inside files: its view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=inside&q=<text> */
export default {
  name: "Search inside files",
  description: "Finds text in every JSON, text and script file of a patch.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true } },
} satisfies Manifest;
