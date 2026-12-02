// The TFT planner's manifest: its view.
import type { Manifest } from "../../api";

/** the TFT data folder (a path view, boot.ts), or ?view=tftplan */
export default {
  name: "TFT planner",
  description: "TFT sets, units and traits.",
  page: true,
  contributes: { view: true, places: { "view.root": true } },
} satisfies Manifest;
