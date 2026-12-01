// The TFT planner's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the TFT data folder (a path view, boot.ts), or ?view=tftplan */
export default {
  name: "TFT planner",
  description: "TFT sets, units and traits.",
  activate: [{ view: "tftplan" }],
  contributes: { places: { "view.root": 0 } },
} satisfies Manifest;
